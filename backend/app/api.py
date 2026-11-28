from typing import Literal

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import UploadFile

from . import config, service
from .nlu.lang import Lang, Parse
from .voice import samples as voice_samples, stt, tts

router = APIRouter()


class Amendment(BaseModel):
    old_paise: int
    new_paise: int


class Row(BaseModel):
    id: str
    type: Literal["delivery", "payment", "deduction"]
    day: str
    day_hi: str
    day_te: str | None = None
    qty: int | None
    rate_paise: int | None
    amount_paise: int
    note: str | None
    source: Literal["seed", "voice", "button", "text"]
    amended: Amendment | None
    only_mine: bool


class Register(BaseModel):
    rows: list[Row]
    balance_paise: int


class GapLine(BaseModel):
    kind: Literal["missing", "amended"]
    row_id: str
    label_hi: str
    label_en: str
    label_te: str | None = None
    amount_paise: int


class Gap(BaseModel):
    total_paise: int
    lines: list[GapLine]


class Proposal(BaseModel):
    proposal_id: str
    type: Literal["delivery", "payment", "deduction", "correction"]
    day: str
    amount_paise: int
    qty: int | None = None
    rate_paise: int | None = None
    note: str | None = None
    target_id: str | None = None
    old_amount_paise: int | None = None
    new_amount_paise: int | None = None


class Dialog(BaseModel):
    state: str
    prompt_hi: str
    prompt_en: str
    prompt_te: str | None = None
    pending: Proposal | None
    retries: int


class MissionStep(BaseModel):
    id: str
    done: bool


class Mission(BaseModel):
    current: int = Field(ge=1, le=5)
    steps: list[MissionStep]


class State(Register):
    session: str
    lang: Lang
    contractor: Register
    gap: Gap
    dialog: Dialog
    mission: Mission


class Heard(BaseModel):
    transcript: str
    grammar_state: str
    source: Literal["audio", "sample", "text"]


class TurnReply(BaseModel):
    text_hi: str
    text_en: str
    text_te: str | None = None
    audio_url: str | None


class Turn(BaseModel):
    heard: Heard
    parse: Parse
    reply: TurnReply
    committed_event_id: str | None
    already_committed: bool
    state: State


class DatedAmendment(Amendment):
    row_id: str
    day_hi: str
    day_te: str | None = None


class Parchi(BaseModel):
    session: str
    lang: Lang
    generated_at: str
    rows: list[Row]
    amendments: list[DatedAmendment]
    my_balance_paise: int
    contractor_balance_paise: int
    gap: Gap


class SessionRequest(BaseModel):
    session: str | None = None


class ResetRequest(SessionRequest):
    lang: Lang = "hi"


class Confirmation(SessionRequest):
    proposal_id: str
    answer: Literal["yes", "no"]


@router.get("/health")
def health(lang: Lang = "hi") -> dict[str, bool | str]:
    stt_ready = stt.is_available() if lang == "hi" else stt.is_available(lang)
    tts_ready = tts.is_available() if lang == "hi" else tts.is_available(lang)
    return {
        "ok": True,
        "lang": lang,
        "stt": "ready" if stt_ready else "unavailable",
        "tts": "ready" if tts_ready else "unavailable",
        "cloud_voice": config.cloud_voice_status(),
    }


@router.get("/tts/{key}.wav")
def reply_wav(key: str) -> FileResponse:
    path = tts.cached_wav(key)
    if path is None:
        raise HTTPException(404, "Readback audio not found")
    return FileResponse(path, media_type="audio/wav")


@router.get("/samples")
def samples(session: str = "demo") -> list[dict[str, str]]:
    return voice_samples.manifest(service.state(session)["lang"])


@router.get("/state", response_model=State, response_model_exclude_unset=True)
def state(session: str = "demo") -> dict:
    return service.state(session)


@router.get("/parchi", response_model=Parchi, response_model_exclude_unset=True)
def parchi(session: str = "demo") -> dict:
    return service.parchi(session)


@router.post("/reset", response_model=State, response_model_exclude_unset=True)
def reset(body: ResetRequest = ResetRequest(), session: str = "demo") -> dict:
    return service.state(body.session if body.session is not None else session, reset=True, lang=body.lang)


@router.post("/mission/compare-opened", response_model=State, response_model_exclude_unset=True)
def compare_opened(body: SessionRequest = SessionRequest(), session: str = "demo") -> dict:
    return service.state(body.session if body.session is not None else session, compare_opened=True)


@router.post("/confirm", response_model=Turn, response_model_exclude_unset=True)
def confirm(body: Confirmation, session: str = "demo") -> dict:
    return service.turn(body.session if body.session is not None else session, "text",
                        body.answer, body.proposal_id)


@router.post("/turn", response_model=Turn, response_model_exclude_unset=True)
async def turn(request: Request) -> dict:
    async with request.form() as form:
        session = form.get("session", request.query_params.get("session", "demo"))
        if not isinstance(session, str):
            raise HTTPException(422, "Expected a text field for session")
        if sum(len(form.getlist(field)) for field in ("audio", "sample_id", "text")) != 1:
            raise HTTPException(422, "Provide exactly one of audio, sample_id, or text")
        audio, sample_id, text = form.get("audio"), form.get("sample_id"), form.get("text")
        if isinstance(text, str):
            content, source = text, "text"
        elif isinstance(audio, UploadFile):
            content, source = await audio.read(), "audio"
        elif isinstance(sample_id, str):
            content, source = sample_id, "sample"
        else:
            raise HTTPException(422, "Expected an audio file or a text field")
    return await run_in_threadpool(service.turn, session, source, content)

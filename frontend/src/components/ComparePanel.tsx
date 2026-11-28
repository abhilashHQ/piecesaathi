import type { Row, State } from "../api";
import { dayInfo, dayLocal, gapLabelLocal, rowSign, rowTitle, rupees, signedRupees } from "../format";
import { t } from "../i18n";
import { useCountUp } from "../hooks";
import { CheckIcon, RowIcon, Spinner } from "./Icons";

interface Props {
  state: State;
  open: boolean;
  opening: boolean;
  onOpen: () => void;
}

function Amount({ row }: { row: Row }) {
  return (
    <span className="num">
      {rowSign(row) > 0 ? "+" : "−"}
      {rupees(row.amount_paise)}
    </span>
  );
}

export function ComparePanel({ state, open, opening, onOpen }: Props) {
  const mine = useCountUp(state.balance_paise);
  const { contractor, gap } = state;
  const lang = state.lang;

  if (!open) {
    return (
      <section className="compare compare-closed" aria-label="Contractor's register">
        <div className="register-cover">
          <span className="register-title">
            <span className="hi">{t(lang, "cmp.bookTitle").local}</span>
            <span className="en">{t(lang, "cmp.bookTitle").en}</span>
          </span>
          <span className="register-due">
            <span className="hi">{t(lang, "cmp.due").local}</span>
            <span className="num">{rupees(contractor.balance_paise)}</span>
          </span>
          <span className="en register-note">His book says this is all that's due. Does her record agree?</span>
        </div>
        <button type="button" className="btn btn-accent btn-wide" onClick={onOpen} disabled={opening}>
          {opening && <Spinner />}
          <span>
            <span className="hi">{t(lang, "cmp.open").local}</span>
            <span className="en">{t(lang, "cmp.open").en}</span>
          </span>
        </button>
      </section>
    );
  }

  const theirs = new Map(contractor.rows.map((r) => [r.id, r]));
  const gapByRow = new Map(gap.lines.map((l) => [l.row_id, l]));

  return (
    <section className="compare compare-open" aria-label="Her record compared with the contractor's register">
      <div className="cmp-grid" role="table">
        <div className="cmp-row cmp-head" role="row">
          <span role="columnheader" className="cmp-day">
            <span className="hi">{t(lang, "cmp.day").local}</span>
            <span className="en">{t(lang, "cmp.day").en}</span>
          </span>
          <span role="columnheader" className="cmp-mine">
            <span className="hi">{t(lang, "cmp.mine").local}</span>
            <span className="en">{t(lang, "cmp.mine").en}</span>
          </span>
          <span role="columnheader" className="cmp-theirs">
            <span className="hi">{t(lang, "cmp.theirs").local}</span>
            <span className="en">{t(lang, "cmp.theirs").en}</span>
          </span>
        </div>
        {state.rows.map((row) => {
          const other = theirs.get(row.id);
          const line = gapByRow.get(row.id);
          const title = rowTitle(row, lang);
          const cls = row.only_mine ? "is-only-mine" : line ? "is-diff" : "is-match";
          return (
            <div key={row.id} className={`cmp-row ${cls}`} role="row">
              <span role="cell" className="cmp-day">
                <span className="hi">{dayLocal(row, lang)}</span>
                <span className="en">{dayInfo(row.day, lang).short}</span>
              </span>
              <span role="cell" className="cmp-mine">
                <span className="cmp-icon">
                  <RowIcon type={row.type} size={18} />
                </span>
                <span className="cmp-what">
                  <span className="hi">{title.local}</span>
                  <span className="cmp-amt">
                    {row.amended && <s className="num">{rupees(row.amended.old_paise)}</s>}
                    <Amount row={row} />
                  </span>
                </span>
              </span>
              <span role="cell" className="cmp-theirs">
                {other ? (
                  <>
                    <Amount row={other} />
                    {!line && <CheckIcon size={16} className="cmp-ok" />}
                  </>
                ) : (
                  <span className="cmp-missing">
                    <span className="hi">{t(lang, "cmp.missing").local}</span>
                    <span className="en">{t(lang, "cmp.missing").en}</span>
                  </span>
                )}
              </span>
            </div>
          );
        })}
        <div className="cmp-row cmp-total" role="row">
          <span role="cell" className="cmp-day">
            <span className="hi">{t(lang, "cmp.due").local}</span>
            <span className="en">{t(lang, "cmp.due").en}</span>
          </span>
          <span role="cell" className="cmp-mine num">{rupees(Math.round(mine.value / 100) * 100)}</span>
          <span role="cell" className="cmp-theirs num">{rupees(contractor.balance_paise)}</span>
        </div>
      </div>

      <div className="gap" aria-live="polite">
        {gap.lines.length === 0 ? (
          <p className="gap-none">
            <span className="hi">{t(lang, "cmp.agree").local}</span>
            <span className="en">{t(lang, "cmp.agree").en}</span>
          </p>
        ) : (
          <>
            <ul className="gap-lines">
              {gap.lines.map((l) => (
                <li key={l.row_id} className={`gap-line k-${l.kind}`}>
                  <span className="num gap-amt">{signedRupees(l.amount_paise)}</span>
                  <span>
                    <span className="hi">{gapLabelLocal(l, lang)}</span>
                    <span className="en">{l.label_en}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="gap-total">
              <span>
                <span className="hi">{t(lang, "cmp.gap").local}</span>
                <span className="en">{t(lang, "cmp.gap", { mine: rupees(state.balance_paise), theirs: rupees(contractor.balance_paise) }).en}</span>
              </span>
              <span className="num gap-total-amt">{rupees(gap.total_paise)}</span>
            </p>
          </>
        )}
      </div>
    </section>
  );
}

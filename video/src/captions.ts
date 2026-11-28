export type Caption = {
  readonly from: number;
  readonly to: number;
  readonly hi: string;
  readonly en: string;
};

// On-screen form of the voiceover in design/STORY.md (frames at 30 fps).
export const captions: Caption[] = [
  {from: 6, to: 118, hi: 'ये शबाना है। पूर्वी दिल्ली में घर पर ज़री का काम करती है।', en: 'This is Shabana, a fictional example. She does zari embroidery at home in East Delhi.'},
  {from: 124, to: 196, hi: 'पैसे पीस के हिसाब से मिलते हैं। सोमवार: 40 पीस, ₹12 पीस।', en: 'She is paid per piece. Monday: 40 pieces at ₹12 each.'},
  {from: 200, to: 274, hi: 'बुधवार ₹300 नकद मिले। गुरुवार धागे के ₹30 कटे।', en: 'Wednesday: ₹300 in cash. Thursday: ₹30 cut for thread.'},
  {from: 282, to: 376, hi: 'आज शनिवार है। ठेकेदार के रजिस्टर में बाकी: ₹150।', en: "Today is Saturday. The contractor's register says ₹150 is due."},
  {from: 380, to: 494, hi: 'पर आज उसने 25 पीस और दिए। क्या शनिवार का बंडल जुड़ा है?', en: "But she delivered 25 more pieces today. Has Saturday's bundle been added?"},
];

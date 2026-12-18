'use strict';
/* ทดสอบการรับคนเข้าพร้อมกัน (ลดการต่อคิว lock + ลดจำนวนคำขอ)
 *  - stu.login / เช็คชื่อ: PIN ถูก = ไม่ต่อคิว lock · PIN ผิด = เข้า lock นับครั้งครบ · ล็อกแล้ว PIN ถูกก็เข้าไม่ได้
 *  - ระบบสอบ exam.sync: ส่งหลายรายการในคำขอเดียว ใช้ opId กันซ้ำร่วมกับ exam.advance/exam.go
 * หมายเหตุ: ตัวจำลองรันทีละคำขอ — วัด "จำนวนครั้งที่เรียก Sheets" ได้ แต่วัดเวลาจริงบน Apps Script ไม่ได้ */
const assert = require('assert');
const { create } = require('./core_server.js');
const { createPair } = require('./pair.js');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ✔ ' + name); }
  catch (e) { fail++; console.log('  ✘ ' + name + '\n      ' + (e && e.stack || e).split('\n').slice(0, 5).join('\n      ')); }
}
const code = r => (r && r.error && r.error.code) || (r && r.ok ? 'OK' : '?');
const ok = r => { assert.strictEqual(r.ok, true, JSON.stringify(r)); return r.data; };
const std = i => String(660000 + i);
const D = n => 'device-' + String(n).padStart(4, '0');
const PIN = '1234';

function world(nStd) {
  const s = create(); s.setup();
  s.A = s.tokenOf('admin@rmutr.ac.th');
  ok(s.api(s.A, 'term.create', { name: '1/2569' }));
  ['t1', 't2'].forEach(n => ok(s.api(s.A, 'user.upsert', { email: n + '@rmutr.ac.th', name: 'อาจารย์ ' + n, systems: ['att', 'exam', 'asg'] })));
  s.T1 = s.tokenOf('t1@rmutr.ac.th'); s.T2 = s.tokenOf('t2@rmutr.ac.th');
  s.cid = ok(s.api(s.T1, 'course.create', { code: 'BIO101', name: 'ชีววิทยา', section: '1' })).courseId;
  s.cid2 = ok(s.api(s.T2, 'course.create', { code: 'CHM201', name: 'เคมี', section: '1' })).courseId;
  const rows = []; for (let i = 1; i <= (nStd === undefined ? 5 : nStd); i++) rows.push({ stdId: std(i), name: 'นักศึกษา ' + i });
  if (rows.length) {
    ok(s.api(s.T1, 'student.importCsv', { courseId: s.cid, rows }));
    ok(s.api(s.T1, 'pin.issueTemp', { courseId: s.cid, all: true })).codes.forEach(c =>
      ok(s.api('', 'pin.setWithTemp', { courseId: s.cid, stdId: c.stdId, tempPin: c.pin, newPin: PIN })));
  }
  return s;
}
const ops = (s, fn) => { const o = s.state.ops, l = s.state.lockOps || 0, n = s.state.lockCount || 0; const r = fn(); return { r, ops: s.state.ops - o, lockOps: (s.state.lockOps || 0) - l, locks: (s.state.lockCount || 0) - n }; };
const names = d => d.students.map(x => x.stdId + ':' + x.name).join(',');

console.log('\nPIN: ไม่ต่อคิวเมื่อถูก · นับครั้งผิดใน lock');
test('stu.login PIN ถูก: ไม่ใช้ lock เลย', () => {
  const s = world(3);
  const m = ops(s, () => ok(s.api('', 'stu.login', { courseId: s.cid, stdId: std(1), pin: PIN })));
  assert.strictEqual(m.locks, 0);
});
test('stu.login PIN ผิด: เข้า lock และนับครั้ง · ครบกำหนดแล้วล็อก แม้ใส่ PIN ถูก', () => {
  const s = world(3);
  const max = Number(s.ctx().Settings.get('pin_max_fail'));
  for (let k = 1; k < max; k++) {
    const m = ops(s, () => s.api('', 'stu.login', { courseId: s.cid, stdId: std(2), pin: '0000' }));
    assert.strictEqual(code(m.r), 'E_PIN_BAD'); assert.strictEqual(m.locks, 1);
    assert.strictEqual(m.r.error.detail.left, max - k);
  }
  assert.strictEqual(code(s.api('', 'stu.login', { courseId: s.cid, stdId: std(2), pin: '0000' })), 'E_PIN_LOCKED');
  assert.strictEqual(code(s.api('', 'stu.login', { courseId: s.cid, stdId: std(2), pin: PIN })), 'E_PIN_LOCKED');
});
test('เคยผิดค้างอยู่ แล้วใส่ถูก: ผ่านทาง lock และล้างตัวนับ', () => {
  const s = world(3);
  assert.strictEqual(code(s.api('', 'stu.login', { courseId: s.cid, stdId: std(3), pin: '0000' })), 'E_PIN_BAD');
  const m = ops(s, () => ok(s.api('', 'stu.login', { courseId: s.cid, stdId: std(3), pin: PIN })));
  assert.strictEqual(m.locks, 1);
  const m2 = ops(s, () => ok(s.api('', 'stu.login', { courseId: s.cid, stdId: std(3), pin: PIN })));
  assert.strictEqual(m2.locks, 0, 'ตัวนับถูกล้างแล้ว');
});
test('เช็คชื่อด้วย PIN บนเครื่องใหม่: lock แค่ครั้งเดียว (เดิม 2) · จำเครื่องไว้ ครั้งหน้าไม่ถาม PIN', () => {
  const s = world(3);
  const o = ok(s.api(s.T1, 'att.open', { courseId: s.cid }));
  assert.strictEqual(code(s.api('', 'att.checkIn', { sessionId: o.sessionId, stdId: std(1), deviceId: D(1) })), 'E_ATT_PIN_REQUIRED');
  const m = ops(s, () => ok(s.api('', 'att.checkIn', { sessionId: o.sessionId, stdId: std(1), deviceId: D(1), pin: PIN })));
  assert.strictEqual(m.locks, 1);
  assert.strictEqual(s.rows('StudentDevices').length, 1, 'จำเครื่องแล้ว');
  ok(s.api(s.T1, 'att.close', { courseId: s.cid, sessionId: o.sessionId }));
  const o2 = ok(s.api(s.T1, 'att.open', { courseId: s.cid }));
  assert.strictEqual(ok(s.api('', 'att.checkIn', { sessionId: o2.sessionId, stdId: std(1), deviceId: D(1) })).already, false, 'เครื่องเดิมไม่ต้องใส่ PIN');
  assert.strictEqual(code(s.api('', 'att.checkIn', { sessionId: o2.sessionId, stdId: std(2), deviceId: D(9), pin: '0000' })), 'E_PIN_BAD');
});

console.log('\nระบบสอบ: exam.sync');
function examWorld() {
  const P = createPair(), core = P.core;
  const fmt = ms => { const d = new Date(ms), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  const inMin = m => fmt(Date.now() + core.state.clockMs + m * 60000);
  P.A = core.tokenOf('admin@rmutr.ac.th');
  ok(core.api(P.A, 'term.create', { name: '1/2569' }));
  ok(core.api(P.A, 'user.upsert', { email: 't1@rmutr.ac.th', name: 'อาจารย์ 1', systems: ['exam'] }));
  P.T1 = core.tokenOf('t1@rmutr.ac.th');
  P.cid = ok(core.api(P.T1, 'course.create', { code: 'BIO101', name: 'ชีววิทยา', section: '1' })).courseId;
  ok(core.api(P.T1, 'student.importCsv', { courseId: P.cid, rows: [1, 2].map(i => ({ stdId: std(i), name: 'น ' + i })) }));
  ok(core.api(P.T1, 'pin.issueTemp', { courseId: P.cid, all: true })).codes.forEach(c => ok(core.api('', 'pin.setWithTemp', { courseId: P.cid, stdId: c.stdId, tempPin: c.pin, newPin: PIN })));
  const X = (t, a, g, op) => ok(P.ex.api(t, a, g, op));
  const CH = ['ถูก', 'ผิด ก', 'ผิด ข'].map(t => ({ c_type: 'text', c_text: t }));
  const z = X(P.T1, 'exam.quiz.save', { courseId: P.cid, title: 'ชุด' });
  for (let i = 1; i <= 4; i++) X(P.T1, 'exam.q.save', { quizId: z.quizId, q_type: 'text', q_text: 'ข้อ ' + i, choices: CH, correct: 0, score: 1 });
  P.round = X(P.T1, 'exam.round.create', { courseId: P.cid, quizId: z.quizId, mode: 'TEST', title: 'สอบ', startAt: inMin(-1), endAt: inMin(90), allowBack: true, totalMinutes: 60, scoreMode: 'SCORE', scoreValue: 4 });
  P.begin = i => {
    const tok = ok(core.api('', 'stu.login', { courseId: P.cid, stdId: std(i), pin: PIN })).token;
    const a = X(tok, 'exam.start', { t: P.round.token }, 'st' + i);
    const paper = X(a.attemptToken, 'exam.paper', {});
    return { tok: a.attemptToken, paper };
  };
  P.X = X;
  return P;
}
const right = q => q.choices.find(c => c.text === 'ถูก').pos;
test('ส่ง 4 ข้อในคำขอเดียว: บันทึกครบ ผลเท่ากับส่งทีละข้อ · ข้อสุดท้ายปิดฉบับ', () => {
  const P = examWorld();
  const a = P.begin(1), qs = a.paper.questions;
  const items = qs.map((q, k) => ({ type: 'adv', opId: 'op' + k, q: q.questionId, pos: right(q), target: k + 1 }));
  const r = P.X(a.tok, 'exam.sync', { items });
  assert.strictEqual(r.results.length, 4);
  assert.ok(r.results.every(x => x.ok), JSON.stringify(r.results));
  const last = r.results[3].data; assert.strictEqual(last.finished, true); assert.strictEqual(last.result.totalScore, 4); assert.strictEqual(last.result.correct, 4);
  // เทียบกับส่งทีละข้อ
  const b = P.begin(2); let fin = null;
  b.paper.questions.forEach((q, k) => { fin = P.X(b.tok, 'exam.advance', { questionId: q.questionId, pos: right(q), target: k + 1 }, 'b' + k); });
  assert.strictEqual(fin.result.totalScore, last.result.totalScore); assert.strictEqual(fin.result.correct, last.result.correct);
});
test('opId เดียวกันส่งซ้ำ (ทีละข้อก่อน แล้วมาแบบชุด) ไม่ทำซ้ำ · รายการที่ผิดถูกตอบเป็น error รายตัว', () => {
  const P = examWorld();
  const a = P.begin(1), qs = a.paper.questions;
  const first = P.X(a.tok, 'exam.advance', { questionId: qs[0].questionId, pos: right(qs[0]), target: 1 }, 'same0');
  const r = P.X(a.tok, 'exam.sync', { items: [
    { type: 'adv', opId: 'same0', q: qs[0].questionId, pos: right(qs[0]), target: 1 },
    { type: 'adv', opId: 'bad', q: 'ไม่มีข้อนี้', pos: 1, target: 2 },
    { type: 'goto', opId: 'g1', target: 0 }
  ] });
  assert.deepStrictEqual(r.results[0].data, first, 'ได้ผลเดิมจากแคชกันซ้ำ');
  assert.strictEqual(r.results[1].ok, false);
  assert.strictEqual(r.results[2].ok, true); assert.strictEqual(r.results[2].data.index, 0);
});
test('exam.sync ต้องใช้ token ผู้ทำข้อสอบ · รายการไม่ใช่ array = ว่าง · จำกัด 30 รายการ', () => {
  const P = examWorld();
  assert.strictEqual(code(P.ex.api('', 'exam.sync', { items: [] })), 'E_AUTH');
  const a = P.begin(1);
  assert.deepStrictEqual(P.X(a.tok, 'exam.sync', { items: 'x' }).results, []);
  const many = []; for (let k = 0; k < 40; k++) many.push({ type: 'goto', opId: 'm' + k, target: 0 });
  assert.strictEqual(P.X(a.tok, 'exam.sync', { items: many }).results.length, 30);
});

console.log(fail ? '\n✘ ไม่ผ่าน ' + fail + ' รายการ (ผ่าน ' + pass + ')' : '\n✔ ผ่านทั้งหมด (' + pass + ' ผ่าน)');
process.exit(fail ? 1 : 0);

# HBT Learning System — สรุปโครงสร้าง (สำหรับ Claude โปรเจกต์อื่นอ่าน)

> สถานะ ณ 29 พ.ย. 2569 · commit ล่าสุด `09f1955` (ให้คะแนนเป็นกลุ่ม) · Core schema **0.11.0** · Exam schema **0.5.0**
> ไฟล์นี้สรุปจากโค้ดจริงใน repo — ถ้าขัดกับ README/CLAUDE.md ให้เชื่อโค้ด (ดูหัวข้อ "ข้อควรระวังเรื่องเลขเวอร์ชัน")

## 1. คืออะไร / ใครใช้
ระบบสอนรวมของอาจารย์ มทร.รัตนโกสินทร์ (ภาษาไทยทั้งหมด): **เช็คชื่อ · ส่งงาน · สอบออนไลน์ · ใบลา · ตารางคะแนน/เกรด · สำรอง/ลบข้อมูลสิ้นภาคเรียน**
- ผู้ใช้: **admin** (ผู้ดูแล) · **teacher** (อาจารย์, ล็อกอิน Google @rmutr.ac.th) · **student** (นักศึกษา, ไม่มีบัญชี Google — เข้าด้วยวิชา + รหัสนักศึกษา + PIN 4 หลัก)
- ใช้งานจริงกับนักศึกษาประมาณ 25 คน · ยังไม่เคยทดสอบโหลดพร้อมกันจริง
- Repo: https://github.com/NCRMUTR/NCLS (public) · เว็บ: https://ncrmutr.github.io/NCLS/

## 2. สถาปัตยกรรมโดยรวม
```
เบราว์เซอร์ (web/ static, GitHub Pages)
   │  POST text/plain  { action, token, opId, args }      ← ไม่มี CORS preflight
   ├──────────────► Core API   = Google Apps Script โปรเจกต์ 1 (gas/)   ชีต HBT_Core  + Drive HBT_Files, HBT_Leave
   └──────────────► Exam API   = Google Apps Script โปรเจกต์ 2 (exam/)  ชีต HBT_Exam  + Drive (รูปข้อสอบ)
Core ⇄ Exam คุยกันด้วย token บริการ (kind 'x') · ใช้ SEC_TOKEN ตัวเดียวกัน
```
- **ไม่มี backend อื่น ไม่มี build step ไม่มี framework**: เว็บเป็น HTML + JS ธรรมดา (IIFE, `window.HBT`) ฝั่งเซิร์ฟเวอร์เป็น Apps Script (ES5-style, `var X = (function(){...})()`)
- ฐานข้อมูล = Google Sheets (1 ชีต = 1 ตาราง, แถวหัวคือชื่อคอลัมน์) · ไฟล์ = Google Drive
- Deploy: เว็บ → push `main` แล้ว GitHub Actions ปล่อยโฟลเดอร์ `web/` (`.github/workflows/pages.yml`, ทำงานเมื่อไฟล์ใน `web/**` เปลี่ยน) · Apps Script → `clasp push` + `clasp create-deployment --deploymentId <id เดิม>` (คง URL เดิม) ทำโดยมนุษย์/ต้องได้รับอนุญาตก่อน

## 3. โครงสร้างโฟลเดอร์
```
gas/    Core API (19 ไฟล์ .gs ที่อยู่ใน Git + appsscript.json · มี Setup.local.gs ในเครื่องที่ไม่ขึ้น Git)
exam/   Exam API (14 ไฟล์ .gs + appsscript.json)
web/    หน้าเว็บ  index.html · t/ (อาจารย์) · s/ (นักศึกษา) · a/ (admin) · assets/ (JS/CSS ร่วม + vendor/)
tests/  ชุดทดสอบ Node (ตัวจำลอง Apps Script) + e2e_*.py (Playwright, แยก)
.github/workflows/pages.yml
เอกสาร: CLAUDE.md (กติกาเหล็ก) · STEPS_FOR_YOU.md · README*.md · INSTALL.md · GUIDE_GIT.md · QUICKSTART_TH.md
```
### Core (`gas/`)
| ไฟล์ | หน้าที่ |
|---|---|
| `Config.gs` | `APP` (ชื่อ, VERSION, TZ, SYSTEMS=`att/exam/asg`, TOKEN_TTL อาจารย์ 8 ชม., MAX_BODY 2MB, MAX_BODY_BIG 9MB, MAX_FILE_MB 6) |
| `Router.gs` | `doPost/doGet`, ตาราง `ROUTES`, `authorize_`, `handle_` |
| `Db.gs` | ชั้น Sheets: `SCHEMA` (ทุกตาราง), `SCHEMA_VERSION`, read/insert/update/bulkPatch/removeWhere, แคชข้าม execution (`XT`) |
| `Util.gs` | `U.E(code)`, ข้อความ error ภาษาไทย (`E_*`), `U.lock`, `U.once` (opId), CSV, วันที่ |
| `Auth.gs` | Google ID token → token ของระบบ (HMAC) · token อาจารย์ `u`, นักศึกษา `s`, บริการ `x` |
| `Users.gs` `Settings.gs` | ผู้ใช้/สิทธิ์ · ค่าตั้งค่า (`SETTING_DEFS`) + ภาคเรียน (`Terms`) |
| `Courses.gs` `Students.gs` `Groups.gs` `Pin.gs` | รายวิชา · รายชื่อ/นำเข้า CSV/ลบแบบ cascade · กลุ่มที่อาจารย์จัด · PIN |
| `Attendance.gs` | เช็คชื่อ (คาบ QR+GPS, รายงาน, คะแนนเข้าเรียน, สถิตินักศึกษา) |
| `Assignments.gs` | ส่งงานเดี่ยว/กลุ่ม, ไฟล์, ให้คะแนน (`grade`), `fileKit` (ตัวช่วยตรวจไฟล์ที่ Leave ใช้ร่วม) |
| `Leave.gs` | ใบลา (v0.11) |
| `Inbox.gs` | ข้อความจากนักศึกษาถึงอาจารย์ |
| `Scores.gs` | ประเภทคะแนน/ตาราง/สรุป/เกรด/ปรับคะแนน |
| `ExamLink.gs` | ปลายทางที่ Exam เรียกเข้ามา (`svc.*`) |
| `Reset.gs` | สำรอง (manifest/mark) + รีเซ็ต/ลบวิชา/ภาคเรียนถาวร |
| `Setup.gs` | `setupCore`, `setupDiag`, `setupCheck`, `setupShowSecret` (รันใน editor ของ Apps Script) · ค่าเฉพาะเครื่องอยู่ใน `Setup.local.gs` (**ไม่ขึ้น Git**) |

### Exam (`exam/`)
`Router.gs` · `Auth.gs` (รับ token u/s/x ของ Core + ออก token `a` ต่อการทำข้อสอบ) · `CoreLink.gs` (เรียก Core) · `Quiz.gs` (แบบทดสอบ/ข้อสอบ/รูป) · `Rounds.gs` (รอบฝึกทำ PRACTISE / รอบสอบ TEST, ติดตามสด) · `Runner.gs` (นักศึกษาทำข้อสอบ) · `Report.gs` · `Sync.gs` (ส่งคะแนนกลับ Core ประเภท EXAM) · `Purge.gs` · `Db.gs` `Util.gs` `Config.gs` `Audit.gs` `Setup.gs`
ตาราง: `Quizzes, Questions, Choices, Rounds, Attempts, Answers, AuditLog`

### Web (`web/`)
- **หน้าอาจารย์ `t/`**: `login` · `home` · `courses` · `course` (หน้าวิชา = เมนูรวม) · `students` · `att` / `att-live` / `att-report` · `asg` / `asg-detail` (ตรวจงาน + ให้คะแนนเป็นกลุ่ม) · `exam` / `exam-questions` / `exam-round` · `scores` (กรอกคะแนน) · `summary` (สรุปคะแนน/เกรด) · `inbox` · `leave` · `backup`
- **หน้านักศึกษา `s/`** (ไม่ล็อกอิน Google): `home` · `scan` (เช็คชื่อ) · `tasks` (งานของฉัน) · `submit` · `exam` · `pin` · `leave`
- **admin `a/`**: `users` · `settings` · `reset`
- **JS ร่วม `assets/`**: `config.js` (GOOGLE_CLIENT_ID, CORE_URL, EXAM_URL — ข้อมูลสาธารณะ commit ได้) · `api.js` (`HBT.api.call`, เซสชันอาจารย์ใน `sessionStorage['hbt.session']`) · `ui.js` (`HBT.$`, `HBT.$$`, `esc`, `toast`, `busy`, `modal`, `fmtBE`, `qrSvg`, `qs`) · `layout.js` (`HBT.page` = เปลือกหน้าอาจารย์ + เมนู) · `stu.js` (เซสชันนักศึกษา `sessionStorage['hbt.stu']`, `HBT.stu.call/loginBox`) · `listkit.js` (ค้นหา/เรียง/เลือก/ทำทีละรายการ) · `csv.js` · `backup-lib.js` · `vendor/` (qrcode, jszip)

## 4. โปรโตคอล API (Core)
- คำขอ: `POST` body เป็น JSON ข้อความ `{ action, token, opId, args }` (`Content-Type: text/plain`)
- คำตอบ: `{ ok:true, data }` หรือ `{ ok:false, error:{ code, msg, detail } }` (รหัส `E_*`, ข้อความไทยอยู่ใน `Util.gs`)
- **ตาราง `ROUTES` ใน `gas/Router.gs`** คือรายการ API ทั้งหมด (เพิ่ม route ใหม่ "ต่อท้าย" เท่านั้น) แต่ละ route ประกาศ:
  - `auth`: `'none'` | `'user'` (อาจารย์/admin) | `'admin'` | `'student'` (token s) | `'service'` (token x) | `{ system:'att'|'exam'|'asg' }` (ต้องมีสิทธิ์ระบบนั้น)
  - `write:true` → ทำใน lock เดียว + กันทำซ้ำด้วย `opId` (retry ปลอดภัย) · `lock:true` → lock แต่ไม่ใช้ opId (ใช้กับ PIN เพราะต้องนับความพยายามทุกครั้ง) · `big:true` → รับ body ใหญ่ (≤ 9 MB, อัปโหลดไฟล์ base64)
- กลุ่ม action: `auth.* user.* settings.* term.* course.* student.* group.* pin.* score.* att.* asg.* inbox.* leave.* backup.* reset.* pub.* stu.* svc.*`
  - `pub.*` ไม่ล็อกอิน (รายชื่ออาจารย์/วิชา/ข้อมูลใบลา) · `stu.*` ใช้ token นักศึกษา · `svc.*` เรียกโดย Exam
  - หน้าเช็คชื่อของนักศึกษา `att.info / att.checkIn / att.requestOverride / att.approvalStatus` เป็น `auth:'none'` (ตรวจสิทธิ์ในฟังก์ชันเอง)
- ตัวอย่างที่ใช้บ่อย: `att.page` (รวม 4 คำขอเป็นครั้งเดียว) · `asg.submissions` · `asg.grade` · `score.summary` · `leave.decide` · `stu.attMine`
- Exam API: `exam.*` (สาธารณะ/นักศึกษา/ผู้ทำข้อสอบ token a/อาจารย์) + `svc.*` (Core เรียกเข้า) — ดู `exam/Router.gs`

## 5. โมเดลความปลอดภัย / ตัวตน
- **อาจารย์**: Google Sign-In → server ตรวจ ID token กับ Google (aud/iss/exp/email_verified/โดเมน `hd`) → ต้องมีอีเมลใน `Users` และ active → ออก token HMAC-SHA256 อายุ 8 ชม. (stateless, ไม่เก็บฝั่ง server) สิทธิ์ที่ admin เปลี่ยนมีผลภายใน ~60 วินาที
- **นักศึกษา**: `stu.login` (courseId + stdId + PIN) → token ชนิด `s` อายุ 2 ชม. ผูกกับวิชา+รหัส · **PIN 1 คนต่อ 1 ภาคเรียน** (ตาราง `StudentPIN` key = `termId|stdId`, เก็บเฉพาะแฮช SHA-256+salt+pepper) · ลืม PIN = รหัสชั่วคราวจากอาจารย์ · ผิดเกินกำหนดล็อกชั่วคราว (`pin_max_fail`, `pin_lock_min`)
- **ระหว่างระบบ**: token `x` (Exam↔Core)
- ความลับที่ห้ามขึ้น Git/แชท: `Setup.local.gs`, `.clasp.json`, `~/.clasprc.json`, ค่า `SEC_TOKEN`, `SEC_PIN` (ดู `.gitignore`)
- เจ้าของวิชาเห็นเฉพาะวิชาตัวเอง · admin เห็นทุกวิชา · ข้อมูลใบลา/ใบรับรองแพทย์เห็นเฉพาะเจ้าของวิชา+admin

## 6. ข้อมูล (Core: ชีต HBT_Core) — `Db.SCHEMA` ใน `gas/Db.gs`
กฎของชั้น DB: **คอลัมน์ใหม่ต้อง "ต่อท้าย" เท่านั้น** (ห้ามแทรก/สลับลำดับ) + เพิ่ม `SCHEMA_VERSION` → ระบบสร้างชีต/คอลัมน์ที่ขาดให้เอง · อ่านด้วย `getValues` · หลายตารางใช้ key ผสม (`course_id|std_id` ฯลฯ)

| กลุ่ม | ตาราง (pk) |
|---|---|
| ระบบ | `Users`(email) · `Terms`(term_id) · `Settings`(key) · `AuditLog`(log_id) |
| วิชา/คน | `Courses`(course_id) · `Students`(row_key=`course_id\|std_id`, มี `group_no`) · `CourseGroups`(grp_key) · `StudentPIN` · `PinRequests` · `StudentDevices` |
| คะแนน | `ScoreTypes`(type_id) · `ScoreRecords`(rec_key=`type_id\|std_id`, มี `locked/auto_value/reason`) · `ScoreAdjust` · `GradeScale` |
| เช็คชื่อ | `AttSessions`(1 แถว=1 คาบ) · `AttRecords`(ขาด = ไม่มีแถว) · `AttDevices` · `AttApprovals` |
| ส่งงาน | `Assignments` · `AsgGroups` · `AsgMembers` · `AsgSubs` · `AsgSubLog` · `AsgFiles` · `AsgGrades`(gr_key=`asg_id\|std_id`) · `Inbox` |
| ใบลา | `LeaveRequests`(leave_id) |

- ตาราง `XT` (Terms, Courses, Users, Students, CourseGroups, Inbox, LeaveRequests) อ่านผ่าน CacheService แบบมีเลขเวอร์ชัน (เขียนเมื่อไรเปลี่ยนเวอร์ชัน → ไม่มีข้อมูลเก่าค้าง)
- `Reset.COURSE_TABLES` = รายชื่อตารางที่มี `course_id` ที่ถูกลบตอนรีเซ็ตวิชา · `STUDENT_CASCADE` (Students.gs) = สิ่งที่ลบตามเมื่อลบนักศึกษา → **ตารางใหม่ที่ผูกวิชา/นักศึกษาต้องเพิ่มทั้งสองที่**
- Drive: `HBT_Files` (โฟลเดอร์ย่อยต่องาน, เก็บไฟล์ส่งงาน) · `HBT_Leave` (ไฟล์ใบลา ไม่แชร์ลิงก์ ดึงผ่าน API เป็น base64) · ฝั่ง Exam เก็บรูปข้อสอบ (ลิงก์แชร์ — ถ้านโยบายมหาวิทยาลัยห้ามแชร์ รูปจะไม่ขึ้นโดยไม่มีคำเตือน)
- ค่าตั้งค่า (`SETTING_DEFS` ใน `Settings.gs`, แก้ได้โดย admin): กลุ่มไฟล์งาน (`file_max_mb`≤6, `file_max_count`, `file_types`) · เช็คชื่อ (`att_radius_m`, `att_normal_min`, `att_close_min`, `att_score_normal/late/absent`, `att_require_pin`, `att_warn_absent`=2) · PIN · ใบลา (`leave_past_days`, `leave_future_days`, `leave_notice`, `leave_form_url`) — ชนิดค่า: int/num/list/bool/text/url

## 7. โมเดลคะแนน (สำคัญ — ทุกระบบเขียนมาที่นี่)
- ประเภทคะแนน `ScoreTypes.source` = `MANUAL` (อาจารย์กรอก; กลางภาค/ปลายภาคใช้ `source_ref` `MID`/`FINAL`) | `ATT` | `EXAM` | `ASSIGN` (สร้างอัตโนมัติ; อาจารย์แก้ได้เฉพาะน้ำหนัก % และการแสดงให้นักศึกษา)
- 5 หมวด (`catOf_`): `att` เข้าเรียน · `asg` คะแนนเก็บ · `exam` ทดสอบ · `mid` · `final`
- `ScoreRecords` เก็บ **คะแนนดิบ** (ไม่ใช่ %) · คะแนนเต็มอยู่ที่ประเภท · **คะแนนรวม = Σ (ได้ ÷ เต็ม × น้ำหนัก%)** · น้ำหนักรวม ≤ 100%
- `score.summary` เพิ่ม: คะแนนปรับรายคน (`ScoreAdjust` บวก/ลบ), เกณฑ์เกรด (`GradeScale`), ปรับทับค่าที่ระบบคิด (`locked` → ซิงก์อัตโนมัติไม่ทับ), ข้อมูลใบลา (**แสดงอย่างเดียว ไม่เข้าสูตร**)
- ที่มาของคะแนนอัตโนมัติ: ปิดคาบ/แก้เช็คชื่อ → `ATT` (% การเข้าเรียน) · `asg.grade` → `ASSIGN` · Exam ปิดรอบ/ซิงก์ → `svc.syncScores` → `EXAM` (ใช้ "ครั้งที่ได้สูงสุด" ของนักศึกษาต่อรอบ)

## 8. กติกาของแต่ละระบบ (จุดที่พลาดง่าย)
**เช็คชื่อ**: สถานะ `normal | late | leave`, ขาด = ไม่มีแถว · เฟสเวลาคำนวณที่ server เท่านั้น · เปิดได้ทีละ 1 คาบต่อวิชา · คะแนนต่อคาบมาจาก `att_score_*` (ตั้งต่อคาบได้) · 1 เครื่อง : 1 คน ต่อคาบ (ชน = ขออนุมัติ) · เครื่องใหม่ต้องใส่ PIN (จำสูงสุด 3 เครื่อง)

**ส่งงาน**: `kind` = `single` | `group` · งานกลุ่ม `group_mode` = `course` (ใช้กลุ่มที่อาจารย์จัด) หรือว่าง/`self` (นักศึกษาจัดเอง) · เฟส open/late/closed คำนวณจาก `due_at/close_at/late_ok` ที่ server · `asg.grade` รับ `grades:[{stdId,score,feedback}]` ≤ 1000 แถว: ตรวจคะแนนเต็ม/รายชื่อ/ซ้ำ · **เขียนทับ feedback ด้วยค่าที่ส่ง** (ไม่ส่ง = หาย) · คะแนนว่าง+feedback ว่าง = ลบเกรดนั้น · งานกลุ่ม = ส่งคะแนนเดียวกันให้ทุกสมาชิก · ซิงก์เข้า `ScoreRecords` ประเภท ASSIGN
  - หน้าตรวจงาน (`asg-detail.js`) มี **ให้คะแนนเป็นกลุ่ม** (ติ๊กหลายแถว → ให้คะแนนเดียวกัน/เต็ม/ล้าง) เป็นฝั่งเว็บล้วน เรียก `asg.grade` คำขอเดียวและแนบ feedback เดิมกลับไปทุกแถว · ค่าเริ่มต้นข้ามแถวที่มีคะแนนแล้วและที่ยังไม่ส่ง

**ใบลา (v0.11)**: นักศึกษาแนบฟอร์ม (บังคับ) + หลักฐานเพิ่ม (ไม่บังคับ) · `type` `sick|personal` · `status` `pending|approved|rejected|cancelled` · `source` `STUDENT|TEACHER` · นักศึกษายกเลิกได้เฉพาะ pending · ≤ 5 ใบ/วัน · ช่วงไม่เกิน 14 วัน · ใบ approved **ไม่กระทบคะแนน** — แสดงเป็น "ล" ในรายงานเช็คชื่อโดย **คำนวณตอนอ่าน** (`Leave.covers`) ไม่เขียนลง `AttRecords` และบันทึกจริง (สแกน/อาจารย์แก้) ชนะใบลาเสมอ · `stu.attMine` ให้สรุปการเข้าเรียน + คำเตือนเมื่อขาด > `att_warn_absent` (ไม่นับลาที่อนุมัติ) · แบบฟอร์มของ admin: ไฟล์เดียวใน ScriptProperties (`LEAVE_FORM_*`) หรือลิงก์ Drive (`leave_form_url`) ที่นักศึกษากดเปิดบนมือถือ

**สอบออนไลน์ (Exam API แยกโปรเจกต์)**: คลังข้อสอบ → รอบ (PRACTISE/TEST) → นักศึกษา `exam.start` ได้ token `a` ต่อครั้งที่ทำ · ตอบข้อไม่ใช้ lock กลาง (แต่ละคนเขียนแถวตัวเอง) · ซิงก์คะแนนกลับ Core เมื่อปิดรอบ/แก้เกณฑ์/กดเอง/ตัวจับเวลา · ล้มเหลวไม่ทำให้งานหลักล้ม (สถานะ ERR) · ห้ามเรียก Core ขณะถือ lock

**สำรอง/ลบ (admin)**: สำรอง = ZIP ประกอบที่เบราว์เซอร์ (JSZip) จากข้อมูลที่ API เดิมให้ (ไม่รวมไฟล์แนบใบลา) · `reset.course` ลบเป็นช่วงๆ ซ้ำได้จน `done` (Drive/Exam ช้า) · ลบถาวร ไม่มีถังขยะ

## 9. ข้อกำหนดของโค้ดเว็บ
- `HBT.$` = `querySelector` (องค์ประกอบเดียว) · `HBT.$$` = อาร์เรย์ — **ห้าม `.forEach/.map/.filter/.length` กับผลของ `HBT.$`** (`web_test.js` ตรวจ)
- หน้า HTML ต้องโหลด script ช่วยให้ครบตามที่ JS ใช้ (`listkit.js`, `csv.js`, `backup-lib.js`, `qrcode.js`) — ชุดทดสอบตรวจให้
- ทุกคำขอเขียนใช้ `HBT.api.call(action, args, {write:true})` (แนบ opId, ส่งซ้ำปลอดภัย) · ปุ่มที่ยิง API ห่อด้วย `HBT.busy(btn, fn)` กันกดซ้ำ
- วันที่เก็บ ค.ศ. แสดง พ.ศ. (`HBT.fmtBE`) · escape ด้วย `HBT.esc` ทุกครั้งที่ใส่ข้อความลง HTML
- หน้าอาจารย์เริ่มด้วย `HBT.page({need:'att'|'asg'|'exam'|'admin'...}, render)`

## 10. ชุดทดสอบ
- รัน `node tests/run_all.js` (Node ≥ 18) — ต้องผ่านทุกชุดก่อน push: `core_test.js … core_test11.js` (จำนวนข้อ 75/68/41/56/49/25/11/14/13/10/34) · `web_test.js` (12) · `core_perf_test.js` (17) · `load_order.js` สำหรับ `gas` และ `exam`
- เป็น **ตัวจำลอง Apps Script/Drive/Sheets** (`tests/gas_stub.js`, `core_server.js`) ไม่ใช่ของจริง
- ตัวจำลองโหลด `gas/Setup.local.gs` / `exam/Setup.local.gs` จริงของเครื่องนั้น → ก่อนรันเทสต์ให้ย้ายสองไฟล์นี้ออกชั่วคราวแล้วคืนที่เดิม (อย่าอ่านเนื้อหา) แล้วรัน
- `tests/e2e_*.py` = Playwright (ต้องมี Python แยก)

## 11. เวิร์กโฟลว์และกติกาเหล็ก (จาก CLAUDE.md)
1. ถามก่อนลงมือเมื่อเปลี่ยนสิ่งนอกโฟลเดอร์ (commit/push/clasp/สร้าง repo/ติดตั้งโปรแกรม)
2. ห้ามความลับขึ้น Git: ก่อน push รัน `git ls-files | grep -E 'Setup\.local\.gs|\.clasp\.json$|\.env'` ต้องไม่มีผลลัพธ์ · ห้าม `git add -A` โดยไม่ดู `git status`
3. โค้ด Apps Script แก้ที่ repo แล้ว `clasp push` เท่านั้น ห้ามแก้ใน editor ของ Apps Script
4. `clasp` รันจากใน `gas/` หรือ `exam/` เท่านั้น (แต่ละโฟลเดอร์มี `.clasp.json` ของตัวเอง)
5. คำสั่งล้มซ้ำ 2 ครั้ง → หยุด รายงานข้อความ error ตามจริง
6. ห้ามเปลี่ยน/ลบ `SEC_PIN` (PIN ทุกคนใช้ไม่ได้) · ห้ามเปลี่ยน `SEC_TOKEN` โดยไม่ได้รับอนุญาต (ทุกคนต้องล็อกอินใหม่ + ต้องแก้ Exam ด้วย)
7. commit message ลงท้ายด้วย `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`
8. หลัก "เพิ่มของใหม่ ไม่แก้ของที่ดีอยู่แล้ว" — ฟีเจอร์ใหม่ต้องไม่เปลี่ยนวิธีคิดคะแนนเดิม

**ขั้นตอนเพิ่มฟีเจอร์ฝั่งเซิร์ฟเวอร์ (แนวทางที่ใช้มาตลอด)**: (1) ตารางใหม่/คอลัมน์ใหม่ต่อท้าย `SCHEMA` + ขึ้น `SCHEMA_VERSION` (2) เพิ่ม route ต่อท้าย `ROUTES` พร้อม `auth/write/lock/big` (3) ผูก `COURSE_TABLES` + `STUDENT_CASCADE` ถ้าผูกวิชา/นักศึกษา (4) ค่าตั้งค่าใหม่เพิ่มใน `SETTING_DEFS` (5) เพิ่มเทสต์ (6) `node tests/run_all.js` ผ่าน (7) ถามผู้ใช้ก่อน commit/push/`clasp push`

## 12. สถานะการปล่อย ณ ตอนนี้
- เว็บ (GitHub Pages) ล่าสุดมีฟีเจอร์ให้คะแนนเป็นกลุ่มแล้ว (ตรวจแล้วว่า `asg-detail.js` บนเว็บจริงมีโค้ดใหม่)
- Core Apps Script deploy ล่าสุดเป็นเวอร์ชันที่มีช่องลิงก์แบบฟอร์มใบลา (`leave_form_url`, commit `c96bb0b`) · commit `09f1955` เป็นงานฝั่งเว็บล้วน ไม่ต้อง `clasp push`
- ใน working tree มีไฟล์ที่ยังไม่ track: `QUICKSTART_TH.pdf` (ฉบับเก่า ไม่ต้อง commit)

## 13. ข้อจำกัด / ข้อควรระวัง
- **ยังไม่เคยทดสอบบน Apps Script/Drive/Google Sign-In จริงในทุกฟีเจอร์ที่เทสต์ผ่านด้วยตัวจำลอง** และยังไม่เคยทดสอบโหลดพร้อมกัน
- **เลขเวอร์ชันไม่สอดคล้องกัน**: `CLAUDE.md`/`README.md` ยังเขียน v0.6.3 · `gas/Config.gs` `APP.VERSION` = `0.6.0` · `Db.SCHEMA_VERSION` = `0.11.0` (ตัวที่สะท้อนฟีเจอร์จริงที่สุด) · Exam `SCHEMA_VERSION` = `0.5.0` — เลข `VERSION` ที่ API ตอบไม่ใช่ตัวบอกว่าฟีเจอร์ใหม่ถูก deploy แล้ว
- รูปในข้อสอบพึ่งการแชร์ลิงก์ Drive (`setSharing` ใน try/catch เงียบ)
- ขีดจำกัด Apps Script: คำขอเดียวช้า (หลายวินาทีตอน cold start) · body ปกติ ≤ 2 MB, อัปโหลด ≤ 9 MB (ไฟล์ ≤ 6 MB) · lock กลางทำให้คำสั่งเขียนเข้าคิวทีละคำขอ
- **GitHub Actions**: อย่ากด Re-run ที่ run เก่า — มันจะ deploy `web/` ของ commit เก่าทับของใหม่ (เคยเกิดแล้ว) ให้ใช้ Run workflow ที่ `main` หรือ re-run เฉพาะ run บนสุด
- เว็บเก็บเซสชันใน `sessionStorage` (ปิดแท็บ = ออกจากระบบ) · token อาจารย์ 8 ชม. · นักศึกษา 2 ชม. (เคยพิจารณา login ยาว/แคช/sync เบื้องหลังแล้ว **ผู้ใช้สั่งไม่ทำ**)

## 14. เอกสารอื่นใน repo (อ่านเพิ่มเมื่อต้องการ)
`CLAUDE.md` (กติกา + ลำดับติดตั้ง S0–S7) · `STEPS_FOR_YOU.md` (ขั้นตอนที่ผู้ใช้ทำเอง A–J) · `README.md` (ระบบทำอะไร ละเอียด) · `README_TEACHER.md` / `README_STUDENT.md` (คู่มือผู้ใช้) · `GUIDE_GIT.md` · `INSTALL.md` · `QUICKSTART_TH.md`

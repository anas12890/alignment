'use strict';
/* ==========================================================================
   Shaft Alignment Training — vanilla JavaScript, no dependencies.
   Sections: 1 state  2 engineering  3 diagrams  4 lessons  5 quizzes  6 views
   ========================================================================== */

/* ---------- 1. State (saved in localStorage when available) ---------- */
const KEY = 'alignTraining.v1';
let state = { lang: 'ar', ans: {}, seen: {}, step: {}, calc: null };
try { Object.assign(state, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* storage blocked */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } };

const L = (ar, en) => (state.lang === 'ar' ? ar : en);
const $ = s => document.querySelector(s);
const n = x => `<bdi dir="ltr">${x}</bdi>`;
const sg = (v, d = 2) => {
  const r = Number(v.toFixed(d));
  return (r > 0 ? '+' : '') + (r === 0 ? 0 : r).toFixed(d);
};

/* ---------- 2. Engineering ----------
   Sign convention (motor = movable, fan = stationary):
   Vertical: dial zeroed at 12, read at 6. Offset y = -R/2 (+ motor high). Slope = -F/D (+ rises to rear).
   Horizontal (viewed from behind motor): zero at 9, read at 3. Offset z = R/2 (+ toward 3). Slope = F/D.
   R = rim reading, F = face reading, + means plunger pushed in. D = face plunger circle diameter.
   Foot position = offset + slope * distance. Correction = - foot position.               */
function solve(c) {
  const R6 = c.R6 - c.sag;                       // remove bracket sag from the vertical rim reading
  const y = -R6 / 2, sy = -c.F6 / c.D;
  const z = c.R3 / 2, sz = c.F3 / c.D;
  return {
    R6, y, sy, z, sz,
    vf: -(y + sy * c.Lf), vr: -(y + sy * c.Lr),
    hf: -(z + sz * c.Lf), hr: -(z + sz * c.Lr)
  };
}

/* SKF Bearing maintenance handbook, table 3, p.169: [max rpm, offset exc, offset acc, ang exc, ang acc] */
const TOL = [[1000, .07, .13, .06, .10], [2000, .05, .10, .05, .08], [3000, .03, .07, .04, .07],
             [4000, .02, .05, .03, .06], [6000, .02, .03, .03, .05]];
const tolFor = rpm => TOL.find(r => rpm <= r[0]);
function grade(v, exc, acc, strict) {
  const a = Math.abs(v), e = 1e-9;
  if (strict ? a < exc - e : a <= exc + e) return ['ex', L('ممتاز', 'Excellent')];
  return a <= acc + e ? ['ac', L('مقبول', 'Acceptable')] : ['no', L('خارج السماحية', 'Out of tolerance')];
}
const badge = g => `<span class="badge ${g[0]}">${g[1]}</span>`;

/* SKF TMAS shim thicknesses in hundredths of mm; SKF advises stacking no more than three. */
const SHIMS = [5, 10, 20, 25, 40, 50, 70, 100, 200, 300];
function shimStack(mm) {
  const target = Math.round(Math.abs(mm) * 100);
  let best = { sum: 0, set: [] };
  (function walk(start, set, sum) {
    const d = Math.abs(sum - target), bd = Math.abs(best.sum - target);
    if (d < bd || (d === bd && set.length < best.set.length)) best = { sum, set: set.slice() };
    if (set.length === 3) return;
    for (let i = start; i < SHIMS.length; i++) walk(i, set.concat(SHIMS[i]), sum + SHIMS[i]);
  })(0, [], 0);
  return { total: best.sum / 100, parts: best.set.map(s => s / 100) };
}

/* Illustrative training case. These readings are NOT from a real machine. */
const CASE = { rpm: 1450, D: 100, Lf: 150, Lr: 450, sag: -0.06, R6: 0.34, F6: 0.08, R3: -0.30, F3: -0.04 };

/* ---------- 3. Diagrams (inline SVG) ---------- */
const fig = (body, cap, h = 220) =>
  `<figure><svg viewBox="0 0 660 ${h}" role="img" aria-label="${cap}">${body}</svg><figcaption>${cap}</figcaption></figure>`;
const rect = (x, y, w, h, fill = '#c9d6df', extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="#22303c" stroke-width="1.5" ${extra}/>`;
const line = (x1, y1, x2, y2, c = '#22303c', w = 2, dash = '') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-dasharray="${dash}"/>`;
const txt = (x, y, s, a = 'middle') => `<text x="${x}" y="${y}" text-anchor="${a}">${s}</text>`;

function figTypes() {
  const unit = (x, dy, rot, label) =>
    line(x, 80, x + 90, 80, '#1d5f8a', 9) + rect(x + 80, 55, 12, 50, '#f2a900') +
    `<g transform="translate(0 ${dy}) rotate(${rot} ${x + 100} 80)">${rect(x + 100, 55, 12, 50, '#f2a900')}${line(x + 102, 80, x + 190, 80, '#b3261e', 9)}</g>` +
    line(x, 80, x + 195, 80, '#22303c', 1, '6 4') + txt(x + 97, 160, label);
  return fig(unit(10, 24, 0, L('متوازٍ (Offset)', 'Parallel (offset)')) + unit(232, 0, 9, L('زاوي (Angular)', 'Angular')) +
    unit(448, 18, 8, L('مركّب', 'Combined')),
  L('أنواع عدم المحاذاة (الانحراف مبالغ فيه للتوضيح). الأزرق: المروحة، الأحمر: المحرك.',
    'Misalignment types (exaggerated). Blue: fan, red: motor.'), 180);
}
function figTrain() {
  return fig(rect(30, 165, 600, 18, '#8ea0ad') + rect(60, 45, 150, 100, '#c9d6df', 'rx="50"') + rect(90, 145, 90, 20) +
    line(210, 95, 310, 95, '#22303c', 10) + rect(305, 70, 16, 50, '#f2a900') + rect(325, 70, 16, 50, '#f2a900') +
    line(340, 95, 420, 95, '#22303c', 10) + rect(420, 55, 170, 80, '#d8e2ea', 'rx="8"') + rect(435, 135, 25, 30) + rect(550, 135, 25, 30) +
    txt(135, 30, L('المروحة (ثابتة)', 'Fan (stationary)')) + txt(505, 40, L('المحرك (متحرك)', 'Motor (movable)')) +
    txt(323, 60, L('الوصلة', 'Coupling')) + txt(330, 207, L('قاعدة مشتركة', 'Common base')),
  L('محرك مربوط مباشرة بمروحة على قاعدة واحدة.', 'Direct-coupled motor and fan on one base.'), 220);
}
function figBolts() {
  const b = (x, y, t, k) => `<circle cx="${x}" cy="${y}" r="17" fill="#f2a900" stroke="#22303c"/>` + txt(x, y + 5, k) + txt(x, y + 36, t);
  return fig(rect(180, 40, 300, 160, '#dbe4ea') + line(60, 120, 180, 120, '#22303c', 10) + txt(75, 100, L('→ المروحة', '← Fan')) +
    b(215, 68, L('أمامي أيسر', 'Front left'), 1) + b(445, 68, L('خلفي أيسر', 'Rear left'), 3) +
    b(215, 152, L('أمامي أيمن', 'Front right'), 4) + b(445, 152, L('خلفي أيمن', 'Rear right'), 2) +
    line(233, 77, 427, 143, '#1d5f8a', 1, '5 4') + line(233, 143, 427, 77, '#1d5f8a', 1, '5 4'),
  L('منظر علوي: ترتيب ربط قطري شائع 1 ← 2 ← 3 ← 4. تعليمات الشركة المصنعة لها الأولوية.',
    'Top view: a common diagonal tightening order 1 → 2 → 3 → 4. Manufacturer instructions take priority.'), 220);
}
function figDial() {
  const g = (x, y, t) => `<circle cx="${x}" cy="${y}" r="24" fill="#fff" stroke="#22303c" stroke-width="3"/>` + line(x, y, x + 10, y - 14, '#b3261e') + txt(x, y - 32, t);
  return fig(line(30, 165, 260, 165, '#22303c', 22) + rect(255, 125, 45, 80, '#c9d6df') +
    line(630, 165, 420, 165, '#22303c', 22) + rect(375, 125, 45, 80, '#f2d27a') +
    rect(215, 140, 22, 50, '#56646f') + line(226, 140, 226, 60, '#56646f', 7) + line(223, 60, 400, 60, '#56646f', 7) +
    g(398, 85, L('المحيط (Rim)', 'Rim')) + line(398, 109, 398, 125, '#22303c', 3) +
    g(315, 108, '') + txt(268, 112, L('الوجه (Face)', 'Face'), 'end') + line(339, 108, 375, 132, '#22303c', 3) + line(315, 60, 315, 84, '#56646f', 5) +
    txt(130, 205, L('عمود المروحة', 'Fan shaft')) + txt(540, 205, L('عمود المحرك', 'Motor shaft')),
  L('طريقة Rim & Face: الحامل على عمود المروحة، والساعتان تلامسان نصف وصلة المحرك.',
    'Rim and face: bracket on the fan shaft, both indicators touch the motor hub.'), 220);
}
function figClock() {
  return fig(`<circle cx="330" cy="120" r="75" fill="#dbe4ea" stroke="#22303c" stroke-width="3"/>` +
    txt(330, 32, '12') + txt(330, 215, '6') + txt(235, 125, '9') + txt(425, 125, '3') +
    txt(330, 115, L('رأسي: 12 ثم 6', 'Vertical: 12 → 6')) + txt(330, 140, L('أفقي: 9 ثم 3', 'Horizontal: 9 → 3')),
  L('مواقع القراءة كالساعة، والناظر يقف خلف المحرك باتجاه المروحة.', 'Clock positions, viewed from behind the motor toward the fan.'), 235);
}
function figFeeler() {
  return fig(rect(100, 150, 460, 40, '#8ea0ad') + `<path d="M200 143 L430 123 L430 75 L200 95 Z" fill="#c9d6df" stroke="#22303c"/>` +
    line(120, 147, 330, 140, '#f2a900', 5) + txt(110, 130, L('فيلر', 'Feeler'), 'start') + txt(470, 120, L('خلوص تحت القدم', 'Gap under foot'), 'start') +
    txt(330, 215, L('قِس الأركان الأربعة لكل قدم', 'Measure all four corners of each foot')),
  L('خلوص غير متساوٍ عبر القدم يعني Angular soft foot.', 'An uneven gap across the foot means angular soft foot.'), 225);
}
/* Live view of the motor position, offsets exaggerated */
function figLive(r, c) {
  const k = 120, clamp = v => Math.max(-55, Math.min(55, v * k));
  const view = (top, o, s, title) => {
    const at = d => top + 70 - clamp(o + s * d);
    return txt(330, top + 14, title) + line(40, top + 70, 620, top + 70, '#1d5f8a', 2, '8 5') +
      line(200, at(0), 560, at(c.Lr), '#b3261e', 7) +
      [[c.Lf, L('أمامي', 'Front')], [c.Lr, L('خلفي', 'Rear')]].map(([d, t]) => {
        const x = 200 + 360 * d / c.Lr, yy = at(d);
        return `<circle cx="${x}" cy="${yy}" r="7" fill="#f2a900" stroke="#22303c"/>` + txt(x, yy - 12, t);
      }).join('') + txt(100, top + 60, L('محور المروحة', 'Fan axis'));
  };
  return fig(view(0, r.y, r.sy, L('منظر جانبي (الأعلى = محرك مرتفع)', 'Side view (up = motor high)')) +
    view(145, r.z, r.sz, L('منظر علوي (الأعلى = جهة الساعة 3)', 'Top view (up = 3 o’clock side)')),
  L('رسم توضيحي بمقياس مبالغ فيه؛ الأرقام في الجدول هي المرجع.', 'Exaggerated sketch; rely on the numbers in the table.'), 290);
}

/* ---------- 4. Lessons ---------- */
const table = (head, rows) => `<div class="table"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const ul = a => `<ul>${a.map(x => `<li>${x}</li>`).join('')}</ul>`;
const note = s => `<div class="note">${s}</div>`;
const danger = s => `<div class="danger">${s}</div>`;
const f = s => `<div class="f">${s}</div>`;
const cite = (...ids) => `<p><small>${L('المراجع', 'Sources')}: ${ids.map(i => `<a href="#refs">[${i}]</a>`).join(' ')}</small></p>`;
const tolTable = () => table([L('السرعة rpm', 'Speed rpm'), L('Offset ممتاز mm', 'Offset excellent mm'), L('Offset مقبول', 'Offset acceptable'), L('زاوي ممتاز mm/100mm', 'Angular excellent mm/100mm'), L('زاوي مقبول', 'Angular acceptable')],
  [['≤1000', .07, .13, .06, .10], ['1000–2000', '0.05', '0.10', .05, .08], ['2000–3000', .03, .07, .04, .07], ['3000–4000', .02, .05, .03, .06], ['4000–6000', '&lt;0.02', .03, '&lt;0.03', .05]].map(r => r.map(n)));

/* Each quiz item: {t:[ar,en], o:[[ar,en]...], a:index} or {t, num, tol, unit}; e = explanation */
const Q = (t, o, a, e) => ({ t, o, a, e });
const N = (t, num, tol, unit, e) => ({ t, num, tol, unit, e });
const same = s => [s, s];

const MODULES = {
  m1: {
    title: ['أساسيات المحاذاة', 'Alignment fundamentals'],
    lessons: [
      { t: ['ما هي المحاذاة؟', 'What is alignment?'],
        h: () => `<p>${L('المحاذاة هي جعل محوري دوران عمود المحرك وعمود المروحة خطًا واحدًا <b>في ظروف التشغيل الفعلية</b>.', 'Alignment means the rotation axes of the motor and fan shafts form one straight line <b>under actual operating conditions</b>.')}</p>
          ${ul([L('تقلل الأحمال على المحامل ومانعات التسرب والوصلة.', 'Lowers load on bearings, seals and coupling.'), L('تقلل الاحتكاك والضوضاء والاهتزاز.', 'Reduces friction losses, noise and vibration.'), L('الوصلة المرنة <b>لا تلغي</b> الحاجة إلى المحاذاة.', 'A flexible coupling does <b>not</b> remove the need to align.')])}${figTrain()}
          ${note(L('هذه المنصة للوصلة المباشرة (Flexible coupling). المراوح بالسيور V-belt تحتاج محاذاة بكرات وهي خارج هذا التدريب.', 'This course covers direct flexible coupling. V-belt fans need pulley alignment, which is not covered here.'))}${cite(1)}`,
        q: [Q(['ما الهدف الأساسي من المحاذاة؟', 'What is the main goal of alignment?'], [['تساوي ارتفاع جسمي المحرك والمروحة', 'Equal height of motor and fan casings'], ['وقوع محوري الدوران على خط واحد أثناء التشغيل', 'Rotation axes collinear during operation'], ['تساوي عزم ربط كل المسامير', 'Equal torque on all bolts']], 1, ['المطلوب هو محاور الدوران لا الأجسام الخارجية.', 'Rotation axes matter, not the outer casings.'])] },
      { t: ['أنواع عدم المحاذاة', 'Misalignment types'],
        h: () => `${figTypes()}${table([L('النوع', 'Type'), L('الوصف', 'Description'), L('الوحدة', 'Unit')], [[L('متوازٍ', 'Parallel'), L('المحوران متوازيان ومتباعدان', 'Axes parallel but apart'), n('mm')], [L('زاوي', 'Angular'), L('المحوران بينهما ميل', 'Axes at a slope to each other'), n('mm/100 mm')], [L('مركّب', 'Combined'), L('الاثنان معًا، وهو الشائع', 'Both together, the usual case'), '—']])}
          <p>${L('كل نوع يُقاس في المستويين الرأسي والأفقي، أي أربعة قيم.', 'Each is measured vertically and horizontally: four values in total.')}</p>${cite(1)}`,
        q: [Q(['محوران متوازيان لكن المحرك أعلى بـ 0.3 mm. هذا:', 'Shafts are parallel but the motor is 0.3 mm high. This is:'], [['انحراف متوازٍ رأسي', 'Vertical parallel offset'], ['انحراف زاوي أفقي', 'Horizontal angularity'], ['Soft foot', 'Soft foot']], 0, ['لا يوجد ميل، فقط إزاحة رأسية.', 'No slope, only a vertical displacement.'])] },
      { t: ['المسامير الأربعة', 'The four hold-down bolts'],
        h: () => `<p>${L('تثبت المسامير أقدام المحرك على القاعدة وتمنع حركته تحت العزم والاهتزاز. الشيمز تحت الأقدام تضبط الارتفاع والميل الرأسي، وتحريك الأقدام جانبيًا يضبط الوضع الأفقي.', 'The bolts clamp the motor feet to the base against torque and vibration. Shims under the feet set height and vertical slope; sliding the feet sets the horizontal position.')}</p>${figBolts()}
          ${ul([L('اربط بمفتاح عزم وعلى مرحلتين على الأقل.', 'Use a torque wrench, in at least two stages.'), L('قيمة العزم من الشركة المصنعة، ولا تُقدَّر باليد.', 'Take the torque value from the manufacturer; never judge by feel.'), L('الأقدام الأمامية (جهة الوصلة) والخلفية تُصحَّح عادةً بقيم <b>مختلفة</b>.', 'Front (coupling end) and rear feet usually need <b>different</b> corrections.')])}${cite(1)}`,
        q: [Q(['من أين تأخذ عزم ربط مسامير القاعدة؟', 'Where does the hold-down bolt torque come from?'], [['من خبرة الفني وإحساس اليد', 'Technician’s feel'], ['أقصى عزم يتحمله المفتاح', 'The wrench maximum'], ['من تعليمات الشركة المصنعة أو مواصفة المصنع', 'Manufacturer or plant specification']], 2, ['العزم الخاطئ يسمح بالحركة أو يتلف المسمار.', 'Wrong torque allows movement or damages the bolt.'])] },
      { t: ['السلامة والفحص المبدئي', 'Safety and pre-checks'],
        h: () => `${danger(L('<b>قبل لمس الوصلة:</b> أوقف المعدة، طبّق العزل والقفل (LOTO)، تحقق من انعدام الطاقة، وأمّن ريشة المروحة من الدوران بفعل الهواء (Windmilling).', '<b>Before touching the coupling:</b> stop the machine, apply lockout/tagout, verify zero energy, and secure the fan impeller against windmilling.'))}
          ${ul([L('القاعدة: لا شروخ، نظيفة، مثبتة جيدًا.', 'Base: no cracks, clean, rigid.'), L('المجاري الهوائية لا تشد جسم المروحة (Duct strain).', 'Ductwork puts no strain on the fan.'), L('المحامل والوصلة سليمة، وفحص Runout للأعمدة.', 'Bearings and coupling sound; check shaft runout.'), L('اضبط المسافة بين نصفي الوصلة حسب المصنع.', 'Set the coupling gap to the maker’s figure.'), L('راعِ التمدد الحراري: استخدم قيم الهدف البارد إن وفرها المصنع.', 'Thermal growth: use the maker’s cold targets if given.')])}${cite(1)}`,
        q: [Q(['وجدت مجرى الهواء يضغط على غلاف المروحة. ماذا تفعل؟', 'A duct is pushing on the fan casing. What do you do?'], [['أعالج الإجهاد ثم أبدأ المحاذاة', 'Remove the strain, then align'], ['أحاذي ثم أتجاهله', 'Align and ignore it'], ['أعوّضه بشيمز إضافية', 'Compensate with more shims']], 0, ['الإجهاد الخارجي يحرك المروحة ويفسد المحاذاة.', 'External strain moves the fan and spoils the alignment.'])] }
    ]
  },
  m2: {
    title: ['الأدوات وطرق القياس', 'Tools and measurement'],
    lessons: [
      { t: ['ساعة القياس (Dial Indicator)', 'Dial indicator'],
        h: () => `<p>${L('تقيس <b>التغيّر</b> في المسافة. في هذا التدريب: دخول الإبرة (الضغط) موجب، وخروجها سالب. دقة شائعة: 0.01 mm.', 'It measures <b>change</b> in distance. Here: plunger pushed in is positive, moving out is negative. Common resolution: 0.01 mm.')}</p>
          <label>${L('حرّك الإبرة (mm)', 'Move the plunger (mm)')}<input type="range" id="dialSlider" min="-50" max="50" value="12"></label>
          <svg viewBox="0 0 660 190" role="img" aria-label="dial"><circle cx="330" cy="95" r="82" fill="#fff" stroke="#22303c" stroke-width="5"/>${txt(330, 32, '0')}${txt(392, 100, '+0.25')}${txt(268, 100, '−0.25')}<line id="needle" x1="330" y1="95" x2="330" y2="30" stroke="#b3261e" stroke-width="3" transform="rotate(43 330 95)"/><text id="dialVal" x="330" y="140" text-anchor="middle">+0.12 mm</text></svg>
          <h3>${L('قبل القياس', 'Before reading')}</h3>${ul([L('ثبّت الحامل بقوة، واضبط الإبرة عموديًا على السطح وفي منتصف مشوارها.', 'Rigid bracket; plunger square to the surface, mid-travel.'), L('قِس ارتخاء الحامل (Sag) على ماسورة صلبة: صفّر عند 12 واقرأ عند 6.', 'Measure bar sag on a rigid pipe: zero at 12, read at 6.'), L('المصحّح = المقروء − الارتخاء.', 'Corrected = reading − sag.'), L('تحقق: R3 + R9 ≈ R6 + R12.', 'Validity check: R3 + R9 ≈ R6 + R12.')])}${cite(6, 7)}`,
        q: [N(['قراءة المحيط عند 6 هي −0.50 وارتخاء الحامل −0.10. ما القراءة المصححة (mm)؟', 'Rim reading at 6 is −0.50 and sag is −0.10. Corrected reading (mm)?'], -0.40, .005, 'mm', ['−0.50 − (−0.10) = −0.40', '−0.50 − (−0.10) = −0.40'])] },
      { t: ['القدمة ذات الورنية (Vernier)', 'Vernier caliper'],
        h: () => `${fig(rect(90, 70, 480, 28, '#dbe4ea') + rect(90, 70, 26, 110) + rect(280, 62, 90, 44, '#f2a900') + rect(280, 100, 26, 80) + line(116, 160, 280, 160, '#b3261e') + txt(198, 150, 'D') + Array.from({ length: 34 }, (_, i) => line(130 + i * 13, 70, 130 + i * 13, i % 5 ? 77 : 84, '#22303c', 1)).join(''), L('قياس بُعد بين فكي القدمة.', 'Measuring a dimension between the jaws.'), 200)}
          ${table([L('استخدمها في', 'Use it for'), L('لا تستخدمها في', 'Do not use it for')], [[L('قطر دائرة إبرة الوجه D، أقطار، خلوص الوصلة، التحقق التقريبي من الأبعاد', 'Face plunger circle D, diameters, coupling gap, dimension checks'), L('قياس انحراف العمودين أو Soft foot — ليست بديلًا عن ساعة القياس', 'Shaft misalignment or soft foot — it does not replace the dial indicator')]])}
          <p>${L('للمسافات الطويلة إلى الأقدام استخدم شريطًا أو مسطرة معدنية. وللتحقق من سماكة شيم رقيق يُفضّل الميكرومتر.', 'Use a steel tape or rule for the long distances to the feet. Prefer a micrometer to verify thin shims.')}</p>`,
        q: [Q(['أي أداة تقيس Soft foot بالمتابعة أثناء فك المسمار؟', 'Which tool tracks soft foot while a bolt is loosened?'], [['القدمة ذات الورنية', 'Vernier caliper'], ['ساعة القياس على قاعدة مغناطيسية', 'Dial indicator on a magnetic base'], ['شريط القياس', 'Tape measure']], 1, ['المطلوب رصد حركة صغيرة لحظيًا.', 'You must watch a very small movement live.'])] },
      { t: ['الفيلر والشيمز', 'Feeler gauge and shims'],
        h: () => `${figFeeler()}<p>${L('سماكات شيمز SKF TMAS (mm):', 'SKF TMAS shim thicknesses (mm):')} ${n(SHIMS.map(s => s / 100).join(' · '))}</p>
          ${ul([L('استخدم ستانلس ستيل؛ النحاس والبراس طريان ويتشوهان.', 'Use stainless steel; copper and brass are soft and deform.'), L('توصي SKF بألا تزيد الطبقات عن ثلاث.', 'SKF advises no more than three in a stack.'), L('نظّف الأسطح وأزل الزوائد، واجعل الشيم تحت القدم بالكامل قدر الإمكان.', 'Clean, deburr, and support the foot fully.')])}${cite(1)}`,
        q: [Q(['تحتاج 0.55 mm. أفضل تركيبة:', 'You need 0.55 mm. Best stack:'], [same('0.50 + 0.05'), same('0.10 × 5 + 0.05'), same('0.25 + 0.20 + 0.05 + 0.05')], 0, ['قطعتان فقط، ولا تتجاوز ثلاث طبقات.', 'Two pieces only; never exceed three.'])] },
      { t: ['ترتيب القياس (Rim & Face)', 'Rim and face setup'],
        h: () => `${figDial()}${figClock()}<p>${L('دوّر العمودين <b>معًا</b> وفي نفس الاتجاه، وتأكد من عدم وجود حركة محورية (Axial float) تفسد قراءة الوجه.', 'Rotate both shafts <b>together</b> in the same direction and control axial float, which corrupts face readings.')}</p>
          ${f('Vertical (zero 12, read 6):\n  offset y = -R / 2      (+ motor high)\n  slope  s = -F / D      (+ rises to rear)\nHorizontal (zero 9, read 3):\n  offset z = +R / 2      (+ toward 3 o\'clock)\n  slope  s = +F / D\nFoot position = offset + slope x distance\nCorrection    = - foot position')}
          ${note(L('الإشارات تخص هذا الترتيب تحديدًا (الحامل على المروحة). أي ترتيب آخر يغيّر الإشارات. وتُبسَّط المسألة هنا بتقييم الـ offset عند مستوى إبرة المحيط.', 'These signs apply only to this setup (bracket on the fan). Other setups change them. As a simplification, offset is evaluated at the rim plunger plane.'))}
          <p>${L('بديل آخر هو Reverse indicator (ساعتان على المحيط)، وتفضّله SKF. وأجهزة الليزر أسرع وأدق متى توفرت.', 'The alternative is the reverse indicator method (two rim readings), which SKF prefers. Laser systems are faster and more accurate where available.')}</p>${cite(1, 6, 7, 8)}`,
        q: [Q(['لماذا تُقسم قراءة المحيط على 2؟', 'Why is the rim reading divided by 2?'], [['لأن الساعة غير دقيقة', 'The gauge is inaccurate'], ['لأن هناك عمودين', 'There are two shafts'], ['لأن الدوران 180° يُظهر ضعف الإزاحة', 'A 180° turn shows twice the offset']], 2, ['TIR يساوي ضعف إزاحة المركزين.', 'TIR equals twice the centreline offset.'])] },
      { t: ['السماحيات وأخطاء القياس', 'Tolerances and errors'],
        h: () => `${tolTable()}${note(L('قيم إرشادية من دليل SKF (ص169) عند عدم وجود مواصفة. <b>حدود الشركة المصنعة أولى دائمًا.</b>', 'General guidelines from the SKF handbook (p.169) when no specification exists. <b>The manufacturer’s limits always come first.</b>'))}
          <h3>${L('أخطاء شائعة', 'Common errors')}</h3>${ul([L('إهمال Sag أو عكس إشارته.', 'Ignoring sag or flipping its sign.'), L('حامل رخو أو إبرة خرجت عن مشوارها.', 'Loose bracket or plunger out of travel.'), L('تفويت لفة كاملة لعقرب الساعة.', 'Missing a full turn of the needle.'), L('القياس قبل معالجة Soft foot.', 'Measuring before fixing soft foot.'), L('عدم إعادة القياس بعد الربط النهائي.', 'Not re-measuring after final tightening.')])}${cite(1)}`,
        q: [N(['ما حد الـ offset الممتاز عند 1450 rpm (mm) حسب الجدول؟', 'Excellent offset limit at 1450 rpm (mm)?'], .05, .001, 'mm', ['فئة 1000–2000: 0.05 mm.', 'The 1000–2000 band: 0.05 mm.'])] }
    ]
  },
  m3: {
    title: ['التدريب العملي: حالة كاملة', 'Practical training: full case'],
    lessons: scenario()
  }
};

function scenario() {
  const c = CASE, r = solve(c), sf = shimStack(r.vf), sr = shimStack(r.vr);
  const rf = sf.total - r.vf, rr = sr.total - r.vr;              // residual foot positions after shimming
  const rs = (rr - rf) / (c.Lr - c.Lf), ry = rf - rs * c.Lf;     // residual slope and offset at the coupling
  const illus = () => note(L('<b>قيم تدريبية افتراضية</b> وليست من معدة حقيقية ولا حدودًا معتمدة من مصنّع.', '<b>Illustrative training values</b>: not from a real machine and not manufacturer-approved limits.'));
  const data = () => table([L('البيان', 'Item'), L('القيمة', 'Value')], [['rpm', n(c.rpm)], ['D', n(c.D + ' mm')], [L('مستوى إبرة المحيط ← القدم الأمامية Lf', 'Rim plane → front feet Lf'), n(c.Lf + ' mm')], [L('← القدم الخلفية Lr', '→ rear feet Lr'), n(c.Lr + ' mm')], ['Sag', n(sg(c.sag) + ' mm')]]);
  return [
    { t: ['1. الوضع الابتدائي', '1. Initial positioning'],
      h: () => `${illus()}${data()}${ul([L('طبّق LOTO ونظّف القاعدة والأقدام.', 'Apply LOTO; clean base and feet.'), L('المروحة هي الثابتة والمحرك هو المتحرك.', 'Fan is stationary, motor is movable.'), L('اضبط خلوص الوصلة، ثم محاذاة تقريبية بالمسطرة (نحو 1 mm).', 'Set coupling gap, then rough-align with a straightedge (about 1 mm).'), L('تأكد من وجود فراغ في ثقوب المسامير يسمح بالتحريك (لا Bolt-bound).', 'Check the bolt holes allow movement (not bolt-bound).')])}${cite(1)}`,
      q: [Q(['لماذا المحرك هو المتحرك غالبًا؟', 'Why is the motor usually the movable machine?'], [['لأنه أسرع', 'It spins faster'], ['لأن المروحة مرتبطة بالمجاري وتعديلها أصعب', 'The fan is tied to ducting and harder to move'], ['لأنه لا يحتاج مسامير', 'It needs no bolts']], 1, ['الآلة المقادة عادةً هي المرجع الثابت.', 'The driven machine is normally the fixed reference.'])] },
    { t: ['2. تشخيص Soft foot', '2. Soft foot diagnosis'],
      h: () => `<p>${L('اربط الأربعة، ثم فك <b>مسمارًا واحدًا</b> وراقب ساعة القياس عند قدمه، ثم أعد ربطه وانتقل للتالي. الحركة الأكبر من 0.05 mm تحتاج تصحيحًا. ثم افحص الأركان بالفيلر.', 'Tighten all four, loosen <b>one bolt</b> while watching a dial at that foot, retighten, move on. Lift above 0.05 mm needs correction. Then check the corners with feelers.')}</p>
        ${table([L('القدم', 'Foot'), L('الارتفاع mm', 'Lift mm'), L('القرار', 'Decision')], [[L('أمامي أيسر', 'Front left'), n('0.02'), '✔'], [L('أمامي أيمن', 'Front right'), n('0.03'), '✔'], [L('خلفي أيسر', 'Rear left'), n('0.14'), L('يُصحَّح', 'Correct')], [L('خلفي أيمن', 'Rear right'), n('0.01'), '✔']])}
        <p>${L('الفيلر يُظهر خلوصًا متساويًا (Parallel soft foot)، فنضيف ', 'Feelers show an even gap (parallel soft foot), so add ')}${n('0.10 + 0.05 = 0.15 mm')}${L('، ثم نعيد الفحص.', ', then re-check.')}</p>${figFeeler()}${cite(1, 3)}`,
      q: [Q(['الفيلر يعطي 0.20 عند ركن و0.02 عند الركن المقابل لنفس القدم. المعالجة:', 'Feelers read 0.20 at one corner and 0.02 at the opposite corner of one foot. Action:'], [['شيم مسطح 0.20', 'A flat 0.20 shim'], ['شد المسمار بقوة أكبر', 'Tighten the bolt harder'], ['تصحيح ميل السطح (تشغيل أو وتد مخصص)', 'Correct the angle (machining or tapered chock)']], 2, ['هذا Angular soft foot، والشيم المسطح لا يعالجه.', 'This is angular soft foot; a flat shim cannot fix it.'])] },
    { t: ['3. القياس بساعة القياس', '3. Dial readings'],
      h: () => `${illus()}${table([L('القراءة', 'Reading'), L('المحيط R', 'Rim R'), L('الوجه F', 'Face F')], [[L('رأسي: عند 6 (صفر عند 12)', 'Vertical: at 6 (zero at 12)'), n(sg(c.R6)), n(sg(c.F6))], [L('أفقي: عند 3 (صفر عند 9)', 'Horizontal: at 3 (zero at 9)'), n(sg(c.R3)), n(sg(c.F3))]])}
        ${f(`R6 corrected = ${sg(c.R6)} - (${sg(c.sag)}) = ${sg(r.R6)}\ny  = -R/2 = ${sg(r.y)} mm            (motor LOW)\nsv = -F/D = ${sg(r.sy * 100, 3)} mm/100 mm\nz  =  R/2 = ${sg(r.z)} mm            (toward 9 o'clock)\nsh =  F/D = ${sg(r.sz * 100, 3)} mm/100 mm`)}
        <p>${L('مقارنة بحدود 1450 rpm: الـ offset الرأسي 0.20 ', 'Against 1450 rpm limits: vertical offset 0.20 is ')}${badge(grade(r.y, .05, .10))}</p>`,
      q: [N(['إذا كانت قراءة المحيط المصححة عند 6 = +0.24، ما قيمة y (بالإشارة)؟', 'If the corrected rim reading at 6 is +0.24, what is y (with sign)?'], -0.12, .005, 'mm', ['y = −R/2 = −0.12 (المحرك منخفض).', 'y = −R/2 = −0.12 (motor low).'])] },
    { t: ['4. حساب التصحيح الرأسي', '4. Vertical correction'],
      h: () => `${f(`Front = -(y + sv x Lf) = -(${sg(r.y)} + (${sg(r.sy, 4)}) x ${c.Lf}) = ${sg(r.vf)} mm\nRear  = -(y + sv x Lr) = -(${sg(r.y)} + (${sg(r.sy, 4)}) x ${c.Lr}) = ${sg(r.vr)} mm`)}<p>${L('الموجب = أضف شيمز تحت <b>القدمين</b> (اليمنى واليسرى). السالب = أزل.', 'Positive = add shims under <b>both</b> feet (left and right). Negative = remove.')}</p>${figLive(r, c)}`,
      q: [N(['بنفس y و sv، كم ملليمترًا تصحيح قدم تبعد 250 mm؟', 'With the same y and sv, what correction at 250 mm (mm)?'], -(r.y + r.sy * 250), .006, 'mm', ['−(−0.20 + (−0.0008 × 250)) = +0.40', '−(−0.20 + (−0.0008 × 250)) = +0.40'])] },
    { t: ['5. اختيار الشيمز', '5. Shim selection'],
      h: () => `${table([L('الأقدام', 'Feet'), L('المطلوب', 'Required'), L('التركيبة (حتى 3)', 'Stack (max 3)'), L('المتبقي', 'Residual')], [[L('الأماميتان', 'Front pair'), n(sg(r.vf)), n(sf.parts.join(' + ')), n(sg(rf))], [L('الخلفيتان', 'Rear pair'), n(sg(r.vr)), n(sr.parts.join(' + ')), n(sg(rr))]])}${note(L('تُضاف هذه القيم فوق تصحيح Soft foot. راعِ أن حد الثلاث طبقات يشمل الموجود تحت القدم: ادمج السماكات في قطع أقل (خصوصًا القدم الخلفية اليسرى).', 'These add to the soft foot correction. The three-shim limit includes what is already under the foot: consolidate thicknesses (especially rear left).'))}`,
      q: [Q(['تحت القدم ثلاث شيمز وتحتاج إضافة 0.20. التصرف الصحيح:', 'A foot already has three shims and needs 0.20 more. Correct action:'], [['أضيف رابعة فوقها', 'Add a fourth'], ['أستبدل المجموعة بسماكات أكبر وأقل عددًا', 'Replace the pack with fewer, thicker shims'], ['أعوّض بشد المسمار أقل', 'Leave the bolt looser']], 1, ['المحافظة على المجموع مع تقليل الأسطح المتلامسة.', 'Keep the total, reduce mating surfaces.'])] },
    { t: ['6. الضبط الأفقي', '6. Horizontal adjustment'],
      h: () => `${f(`Front = -(z + sh x Lf) = ${sg(r.hf)} mm\nRear  = -(z + sh x Lr) = ${sg(r.hr)} mm\n(+ move toward 3 o'clock, - toward 9 o'clock)`)}${ul([L('ضع ساعة قياس على القدم الأمامية وأخرى على الخلفية لمراقبة الحركة.', 'Watch the movement with a dial at the front foot and another at the rear.'), L('حرّك بمسامير الدفع (Jacking bolts)، لا بالطرق.', 'Move with jacking bolts, not hammer blows.'), L('مسامير التثبيت مرتخية قليلًا بما يسمح بالحركة دون رفع.', 'Bolts eased just enough to slide without lifting.')])}`,
      q: [Q(['ناتج التصحيح الأفقي للقدم الأمامية +0.21. ماذا تفعل؟', 'Front horizontal correction is +0.21. What do you do?'], [['أحرك الأمام 0.21 نحو الساعة 3', 'Move the front 0.21 toward 3 o’clock'], ['أضيف شيم 0.21', 'Add a 0.21 shim'], ['أحرك الأمام 0.21 نحو الساعة 9', 'Move the front 0.21 toward 9 o’clock']], 0, ['الأفقي يُصحَّح بالتحريك، والموجب نحو 3.', 'Horizontal is corrected by sliding; positive is toward 3.'])] },
    { t: ['7. ربط المسامير', '7. Tightening'],
      h: () => `${figBolts()}${ul([L('مرحلة أولى خفيفة بالترتيب القطري، ثم العزم النهائي بنفس الترتيب.', 'A light first pass in diagonal order, then final torque in the same order.'), L('راقب ساعتي القدمين: أي حركة ملحوظة تعني Soft foot أو انزلاقًا.', 'Watch the foot dials: noticeable movement means soft foot or slipping.'), L('استخدم قيمة العزم المعتمدة، وأبعد مسامير الدفع بعد الربط إن نص المصنع.', 'Use the approved torque; back off jacking bolts afterwards if the maker says so.')])}${cite(1)}`,
      q: [Q(['أثناء الربط تحركت الساعة 0.12 mm رأسيًا عند قدم. المعنى الأرجح:', 'While tightening, a foot dial moves 0.12 mm vertically. Most likely:'], [['العزم ممتاز', 'Torque is perfect'], ['بقي Soft foot ويجب فحصه', 'Soft foot remains; check it'], ['يجب تغيير الوصلة', 'Replace the coupling']], 1, ['حركة أكبر من 0.05 mm تشير إلى عدم استقرار القدم.', 'Movement above 0.05 mm shows the foot is not seated.'])] },
    { t: ['8. التحقق بعد الربط', '8. Verify after tightening'],
      h: () => `<p>${L('أعد القياس كاملًا <b>بعد</b> العزم النهائي. بافتراض أن الشيمز دخلت كما هي، فالمتبقي النظري:', 'Repeat all readings <b>after</b> final torque. If the shims seat as intended, the theoretical residual is:')}</p>
        ${f(`slope  = (${sg(rr)} - (${sg(rf)})) / (${c.Lr} - ${c.Lf}) = ${sg(rs * 100, 3)} mm/100 mm\noffset = ${sg(rf)} - slope x ${c.Lf} = ${sg(ry, 3)} mm`)}<p>Offset ${badge(grade(ry, .05, .10))} — ${L('زاوي', 'Angular')} ${badge(grade(rs * 100, .05, .08))}</p>
        ${note(L('القياس الفعلي هو الحكم، وليس الحساب. بعد تشغيل تجريبي أعد التحقق.', 'The actual reading decides, not the calculation. Re-check after a test run.'))}${cite(1)}`,
      q: [N(['بعد الربط قراءة المحيط المصححة عند 6 = +0.06. ما قيمة |offset| (mm)؟', 'After torque the corrected rim reading at 6 is +0.06. What is |offset| (mm)?'], .03, .002, 'mm', ['0.06 ÷ 2 = 0.03، ضمن 0.05.', '0.06 ÷ 2 = 0.03, within 0.05.'])] },
    { t: ['9. التسجيل والتقييم', '9. Record and evaluate'],
      h: () => `${table([L('البند', 'Item'), L('قبل', 'As found'), L('بعد (محسوب)', 'As left (calculated)'), L('الحد الممتاز', 'Excellent limit')], [[L('Offset رأسي mm', 'Vertical offset mm'), n(sg(r.y)), n(sg(ry, 3)), n('0.05')], [L('زاوي رأسي mm/100', 'Vertical angular mm/100'), n(sg(r.sy * 100, 3)), n(sg(rs * 100, 3)), n('0.05')], [L('Offset أفقي mm', 'Horizontal offset mm'), n(sg(r.z)), L('يُقاس', 'measure'), n('0.05')], [L('زاوي أفقي mm/100', 'Horizontal angular mm/100'), n(sg(r.sz * 100, 3)), L('يُقاس', 'measure'), n('0.05')]])}
        <p>${L('سجّل: رقم المعدة، التاريخ، الفني، الأداة و Sag، قيم Soft foot، الشيمز لكل قدم، العزم، القراءات قبل وبعد، ومصدر السماحية.', 'Record: asset number, date, technician, tool and sag, soft foot values, shims per foot, torque, as-found and as-left readings, and the tolerance source.')}</p><button type="button" data-print>${L('طباعة', 'Print')}</button>${cite(1)}`,
      q: [Q(['أي تقرير هو المقبول؟', 'Which report is acceptable?'], [['"تمت المحاذاة" فقط', '“Alignment done” only'], ['القراءات النهائية فقط', 'Final readings only'], ['قراءات قبل وبعد، الشيمز، العزم، ومصدر السماحية', 'As-found and as-left, shims, torque, tolerance source']], 2, ['بدون "قبل" لا يمكن تحليل السبب لاحقًا.', 'Without as-found data the cause cannot be analysed later.'])] }
  ];
}

/* ---------- 5. Final assessment: beginner -> advanced ---------- */
const LV = [['مبتدئ', 'Beginner'], ['متوسط', 'Intermediate'], ['متقدم', 'Advanced']];
const FINAL = [
  [0, Q(['أول خطوة قبل أي قياس:', 'First step before any measurement:'], [['تركيب الساعة', 'Mount the dial'], ['العزل والقفل LOTO', 'Lockout/tagout'], ['فك الوصلة', 'Open the coupling']], 1, ['السلامة أولًا.', 'Safety first.'])],
  [0, Q(['ماذا تصحح الشيمز؟', 'What do shims correct?'], [['الارتفاع والميل الرأسي', 'Height and vertical slope'], ['الوضع الأفقي', 'Horizontal position'], ['اتزان المروحة', 'Fan balance']], 0, ['الأفقي يُصحَّح بالتحريك.', 'Horizontal is corrected by sliding.'])],
  [0, Q(['متى تُعالج Soft foot؟', 'When is soft foot fixed?'], [['بعد المحاذاة', 'After alignment'], ['عند ظهور اهتزاز فقط', 'Only if vibration appears'], ['قبل المحاذاة الدقيقة', 'Before precision alignment']], 2, ['وإلا تغيرت القراءات مع كل ربط.', 'Otherwise readings change at every tightening.'])],
  [0, Q(['الشيمز المناسبة مصنوعة من:', 'Suitable shims are made of:'], [['نحاس أحمر', 'Copper'], ['ستانلس ستيل', 'Stainless steel'], ['كرتون مقوى', 'Card']], 1, ['لا تتشوه ولا تصدأ.', 'They neither creep nor corrode.'])],
  [1, N(['المحيط عند 6 (صفر عند 12) = −0.18، Sag = −0.04. ما y بالإشارة (mm)؟', 'Rim at 6 (zero at 12) = −0.18, sag = −0.04. y with sign (mm)?'], .07, .002, 'mm', ['المصحح −0.14، y = +0.07 (المحرك مرتفع).', 'Corrected −0.14, y = +0.07 (motor high).'])],
  [1, N(['F6 = −0.06 و D = 120 mm. ما الميل الرأسي بالإشارة (mm/100 mm)؟', 'F6 = −0.06, D = 120 mm. Vertical slope with sign (mm/100 mm)?'], .05, .002, 'mm/100', ['−(−0.06)/120 × 100 = +0.05', '−(−0.06)/120 × 100 = +0.05'])],
  [1, Q(['عند 2950 rpm قيمة offset = 0.05 mm. التقييم:', 'At 2950 rpm, offset is 0.05 mm. Rating:'], [['ممتاز', 'Excellent'], ['مقبول وليس ممتازًا', 'Acceptable, not excellent'], ['مرفوض', 'Rejected']], 1, ['ممتاز ≤0.03، مقبول ≤0.07.', 'Excellent ≤0.03, acceptable ≤0.07.'])],
  [1, Q(['قراءات المحيط: R3 = +0.10، R9 = −0.30، R6 = +0.15، R12 = 0. الاستنتاج:', 'Rim: R3 = +0.10, R9 = −0.30, R6 = +0.15, R12 = 0. Conclusion:'], [['القراءات صحيحة', 'Readings are valid'], ['المحرك محاذى', 'Motor is aligned'], ['القراءات غير متسقة: افحص الحامل وأعد القياس', 'Inconsistent: check the bracket and repeat']], 2, ['R3+R9 = −0.20 بينما R6+R12 = +0.15.', 'R3+R9 = −0.20 while R6+R12 = +0.15.'])],
  [2, N(['y = +0.10 و الميل = +0.0004 (mm/mm). ما التصحيح الرأسي عند 500 mm (mm، بالإشارة)؟', 'y = +0.10, slope = +0.0004 mm/mm. Vertical correction at 500 mm (mm, signed)?'], -.30, .003, 'mm', ['−(0.10 + 0.0004×500) = −0.30: أزل 0.30.', '−(0.10 + 0.0004×500) = −0.30: remove 0.30.'])],
  [2, Q(['المحاذاة ممتازة باردًا لكن الاهتزاز يرتفع بعد التسخين. أول ما تفحصه:', 'Excellent cold alignment, but vibration rises when hot. Check first:'], [['التمدد الحراري وإجهاد المجاري وقيم الهدف', 'Thermal growth, duct strain and targets'], ['لون الطلاء', 'Paint colour'], ['زيادة شيمز عشوائيًا', 'Add shims at random']], 0, ['قد يتحرك المحوران حراريًا.', 'The shafts can move thermally.'])],
  [2, Q(['اهتزاز عند ضعف سرعة الدوران (2X) يعني:', 'Vibration at twice running speed (2X) means:'], [['عدم محاذاة مؤكد', 'Misalignment for certain'], ['مؤشر محتمل يحتاج تأكيدًا بالقياس', 'A possible sign that needs confirmation'], ['عدم اتزان فقط', 'Unbalance only']], 1, ['عيوب أخرى قد تنتج 2X، وقد لا يظهر 2X مع وجود عدم محاذاة.', 'Other faults can produce 2X, and misalignment may not show it.'])],
  [2, Q(['قدم المحرك Bolt-bound ولا تتحرك للمطلوب. الحل الأنسب:', 'The motor is bolt-bound and cannot move far enough. Best option:'], [['ترك الانحراف', 'Accept the error'], ['الطرق على المحرك', 'Hammer the motor'], ['تقييم تحريك المروحة أو تعديل الثقوب بموافقة هندسية', 'Move the fan or modify holes with engineering approval']], 2, ['SKF تذكر تحريك الآلة الثابتة قليلًا في هذه الحالة.', 'SKF notes the stationary machine may be moved slightly.'])]
];
FINAL.forEach(x => { x[1].lv = x[0]; });

/* ---------- References (checked December 2026) ---------- */
const REFS = [
  [1, 'SKF Bearing maintenance handbook (ch. 6, alignment; tolerance table p.169)', 'SKF Group', null, 'https://web.mit.edu/course/2/2.70/Reading%20Materials/SKF-bearing-maintenance-handbook.pdf'],
  [2, 'SKF Shaft Alignment Tool TKSA 20 — Quick Start Guide (MP5370E). Its single maximum-limit table differs slightly from [1].', 'SKF', '2013-02', 'https://nonprod.docs.rs-online.com/1e52/0900766b8130b8cc.pdf'],
  [3, 'Achieving proper alignment by detecting and correcting soft foot (0.05 mm criterion; full page may require membership)', 'EASA', null, 'https://easa.com/resources/trade_press/achieving-proper-alignment-by-detecting-and-correcting-soft-foot'],
  [4, 'ANSI/ASA S2.75-2017/Part 1 (R2025): Shaft Alignment Methodology (paid standard; not the source of the tables here)', 'ANSI / Acoustical Society of America', '2017, reaffirmed 2025', 'https://webstore.ansi.org/standards/asa/asaansis2752017partr2025'],
  [5, 'ANSI/ASA S2.75-2017/Part 1 Shaft Alignment Methodology (overview paper)', 'E. Vogel, Turbomachinery Laboratory, Texas A&M', '2018', 'https://oaktrust.library.tamu.edu/bitstream/handle/1969.1/175032/07_Vogel.pdf?sequence=1'],
  [6, 'Rim & Face Alignment Method', 'Reliabilityweb', null, 'https://reliabilityweb.com/amp/rim_face_alignment_method-2656028940'],
  [7, 'Rim and Face method overview', 'ACOEM', null, 'https://www.acoem.com/en/blog/rim-and-face-method-overview/'],
  [8, 'Shaft Alignment Handbook, 4th ed. (textbook)', 'J. Piotrowski, R. Piotrowski, CRC Press', '2026', 'https://www.routledge.com/Shaft-Alignment-Handbook/Piotrowski-Piotrowski/p/book/9781032751801'],
  [9, 'Vibration analysis of parallel misaligned shaft with ball bearing system. Songklanakarin J. Sci. Technol. 33(1):61-68 (peer reviewed)', 'V. Hariharan, P.S.S. Srinivasan', '2011', 'https://sjst.psu.ac.th/journal/33-1/0125-3395-33-1-61-68.pdf'],
  [10, 'Vibration characteristics of a rotor-bearing system caused due to coupling misalignment – a review. Vibroengineering Procedia 39', 'A. Kumar, P. Sathujoda, V. Ranjan', '2021', 'https://doi.org/10.21595/vp.2021.22195'],
  [11, 'Vibration analysis of a motor-flexible coupling-rotor system subject to misalignment and unbalance, Part I. J. Sound Vib. 176(5):663-679', 'M. Xu, R. D. Marangoni', '1994', 'https://doi.org/10.1006/jsvi.1994.1405'],
  [12, 'Standard approach – new guidelines on shaft alignment and machinery installation', 'Easy-Laser', null, 'https://easylaser.com/en-us/knowledge-hub/standard-approach-new-guidelines-on-shaft-alignment-and-machinery-installation']
];

/* ---------- 6. Views ---------- */
const lessonDone = (m, i) => MODULES[m].lessons[i].q.every((_, j) => state.ans[`${m}.${i}.${j}`]);
const progress = m => Math.round(100 * MODULES[m].lessons.filter((_, i) => lessonDone(m, i)).length / MODULES[m].lessons.length);
const bar = p => `<div class="bar" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></div>${n(p + '%')}`;
const allItems = () => {
  const out = {};
  Object.entries(MODULES).forEach(([m, mod]) => mod.lessons.forEach((l, i) => l.q.forEach((q, j) => { out[`${m}.${i}.${j}`] = q; })));
  FINAL.forEach((x, i) => { out[`f.${i}`] = x[1]; });
  return out;
};
const score = prefix => {
  const ids = Object.keys(allItems()).filter(k => k.startsWith(prefix));
  return { total: ids.length, done: ids.filter(k => state.ans[k]).length, right: ids.filter(k => state.ans[k] && state.ans[k].ok).length };
};
const pick = a => a[state.lang === 'ar' ? 0 : 1];

function quizItem(id, q) {
  const a = state.ans[id];
  const body = q.o
    ? q.o.map((o, i) => `<button type="button" class="opt ${a ? (i === q.a ? 'right' : i === a.v ? 'wrong' : '') : ''}" data-q="${id}" data-i="${i}" ${a ? 'disabled' : ''}>${a && i === q.a ? '✔ ' : a && i === a.v ? '✘ ' : ''}<bdi>${pick(o)}</bdi></button>`).join('')
    : `<div class="num"><input id="in-${id}" inputmode="decimal" aria-label="${q.unit}" placeholder="${q.unit}" value="${a ? a.v : ''}" ${a ? 'disabled' : ''}><button type="button" data-num="${id}" ${a ? 'disabled' : ''}>${L('تحقق', 'Check')}</button></div>`;
  const fb = a ? `<div class="fb ${a.ok ? 'ok' : 'no'}" role="status"><b>${a.ok ? L('إجابة صحيحة.', 'Correct.') : L('غير صحيحة.', 'Incorrect.')}</b> ${!a.ok && !q.o ? L('الصحيح: ', 'Answer: ') + n(Number(q.num.toFixed(3))) + ' — ' : ''}${pick(q.e)}</div>` : '';
  return `<div class="q">${q.lv !== undefined ? `<span class="level">${pick(LV[q.lv])}</span>` : ''}<p>${pick(q.t)}</p>${body}${fb}</div>`;
}
function quizBlock(prefix, items) {
  const s = score(prefix);
  return `<h2>${L('اختبر فهمك', 'Check your understanding')}</h2>${items.map((q, j) => quizItem(prefix + j, q)).join('')}
    <p>${L('الدرجة', 'Score')}: ${n(`${s.right} / ${s.total}`)} <button type="button" class="ghost" style="color:var(--blue)" data-reset="${prefix}">${L('إعادة المحاولة', 'Retry')}</button></p>`;
}

const VIEWS = {
  home() {
    const s = score(''), fin = score('f.');
    return `<h1>${L('محاذاة المحرك الكهربائي مع المروحة الصناعية', 'Electric motor to industrial fan alignment')}</h1>
      ${danger(L('مادة تدريبية. لا تغني عن تعليمات الشركة المصنعة وإجراءات السلامة بالموقع والإشراف المؤهل.', 'Training material. It does not replace manufacturer instructions, site safety procedures or qualified supervision.'))}
      <div class="grid">${Object.entries(MODULES).map(([k, m]) => `<div class="card"><h2>${pick(m.title)}</h2>${bar(progress(k))}<p><a class="btn" href="#${k}">${L('ابدأ / تابع', 'Start / continue')}</a></p></div>`).join('')}
      <div class="card"><h2>${L('حاسبة المحاذاة', 'Alignment calculator')}</h2><p>${L('أدخل قراءاتك واحصل على تصحيح كل قدم.', 'Enter readings, get each foot correction.')}</p><a class="btn" href="#calc">${L('افتح', 'Open')}</a></div>
      <div class="card"><h2>${L('ملخص الأداء', 'Performance')}</h2><p>${L('الإجابات الصحيحة', 'Correct answers')}: ${n(`${s.right} / ${s.total}`)}<br>${L('التقييم النهائي', 'Final assessment')}: ${n(`${fin.right} / ${fin.total}`)}</p><a class="btn" href="#final">${L('التقييم النهائي', 'Final assessment')}</a></div></div>`;
  },
  module(k) {
    const m = MODULES[k], i = Math.min(state.step[k] || 0, m.lessons.length - 1), l = m.lessons[i];
    return `<h1>${pick(m.title)}</h1>${bar(progress(k))}
      <div class="steps">${m.lessons.map((x, j) => `<button type="button" data-step="${j}" class="${lessonDone(k, j) ? 'done' : ''}" ${j === i ? 'aria-current="step"' : ''} aria-label="${pick(x.t)}">${j + 1}</button>`).join('')}</div>
      <article class="card"><h2>${pick(l.t)}</h2>${l.h()}</article><section class="card">${quizBlock(`${k}.${i}.`, l.q)}</section>
      <div class="pager"><button type="button" data-step="${i - 1}" ${i ? '' : 'disabled'}>${L('السابق', 'Previous')}</button>
      ${i < m.lessons.length - 1 ? `<button type="button" data-step="${i + 1}">${L('التالي', 'Next')}</button>` : `<a class="btn" href="#${k === 'm1' ? 'm2' : k === 'm2' ? 'm3' : 'final'}">${L('القسم التالي', 'Next module')}</a>`}</div>`;
  },
  calc() {
    const c = state.calc || CASE;
    const fields = [['rpm', L('السرعة rpm', 'Speed rpm')], ['D', L('قطر دائرة إبرة الوجه D (mm)', 'Face plunger circle D (mm)')], ['Lf', L('إلى القدم الأمامية Lf (mm)', 'To front feet Lf (mm)')], ['Lr', L('إلى القدم الخلفية Lr (mm)', 'To rear feet Lr (mm)')], ['sag', 'Sag (mm)'], ['R6', L('محيط رأسي: عند 6 (صفر 12)', 'Rim at 6 (zero 12)')], ['F6', L('وجه رأسي: عند 6', 'Face at 6')], ['R3', L('محيط أفقي: عند 3 (صفر 9)', 'Rim at 3 (zero 9)')], ['F3', L('وجه أفقي: عند 3', 'Face at 3')]];
    return `<h1>${L('حاسبة المحاذاة', 'Alignment calculator')}</h1>
      ${note(L('تعمل فقط مع ترتيب Rim & Face الموضح في درس القياس: الحامل على المروحة، ودخول الإبرة موجب، والهدف صفر (بدون تعويض حراري).', 'Valid only for the rim and face setup in the lesson: bracket on the fan, plunger in = positive, zero target (no thermal offset).'))}
      <form class="card" id="calcForm"><div class="fields">${fields.map(([k, t]) => `<label>${t}<input name="${k}" inputmode="decimal" value="${c[k]}"></label>`).join('')}</div></form><div id="calcOut" aria-live="polite">${calcResult(c)}</div>`;
  },
  final() {
    const s = score('f.'), pct = Math.round(100 * s.right / s.total);
    const levels = LV.map((v, lv) => { const ids = FINAL.map((x, i) => [x[0], i]).filter(x => x[0] === lv); return [pick(v), n(`${ids.filter(x => state.ans['f.' + x[1]]?.ok).length} / ${ids.length}`)]; });
    const mods = Object.entries(MODULES).map(([k, m]) => { const q = score(k + '.'); return [pick(m.title), n(`${q.right} / ${q.total}`)]; });
    const summary = s.done === s.total ? `<div class="${pct >= 80 ? 'note' : 'danger'}"><b>${n(pct + '%')} — ${pct >= 80 ? L('اجتزت التقييم.', 'Passed.') : L('راجع الأقسام ثم أعد المحاولة.', 'Review the modules and retry.')}</b></div>` : `<p>${L('أجبت', 'Answered')} ${n(`${s.done} / ${s.total}`)}</p>`;
    return `<h1>${L('التقييم النهائي', 'Final assessment')}</h1><p>${L('حد النجاح التدريبي المقترح 80%.', 'Suggested training pass mark: 80%.')}</p>
      <section class="card">${quizBlock('f.', FINAL.map(x => x[1]))}${summary}</section>
      <section class="card"><h2>${L('ملخص الأداء', 'Performance summary')}</h2>${table([L('المستوى', 'Level'), L('الصحيح', 'Correct')], levels)}<br>${table([L('القسم', 'Module'), L('الصحيح', 'Correct')], mods)}
      <p><button type="button" data-print>${L('طباعة', 'Print')}</button> <button type="button" data-wipe>${L('مسح كل التقدم', 'Clear all progress')}</button></p></section>`;
  },
  refs() {
    return `<h1>${L('المكتبة الفنية', 'Technical reference library')}</h1><p>${L('تم التحقق من الروابط عبر البحث في ديسمبر 2026. المراجع الأصلية بالإنجليزية، وبعضها مدفوع.', 'Links were located by web search in December 2026. Some sources are paid.')}</p>
      <ol class="card refs" dir="ltr">${REFS.map(([i, t, a, d, u]) => `<li value="${i}"><b>${t}</b><br>${a} · ${d || 'date not stated'}<br><a href="${u}" target="_blank" rel="noopener">${u}</a></li>`).join('')}</ol>`;
  }
};

function calcResult(c) {
  if (Object.keys(CASE).some(k => !Number.isFinite(c[k]))) return danger(L('أدخل أرقامًا في كل الخانات.', 'Enter a number in every field.'));
  if (!(c.D > 0 && c.Lf > 0 && c.Lr > c.Lf && c.rpm > 0)) return danger(L('يجب أن تكون D و Lf و rpm موجبة، وأن يكون Lr أكبر من Lf.', 'D, Lf and rpm must be positive and Lr greater than Lf.'));
  const r = solve(c), t = tolFor(c.rpm);
  const rows = [[L('Offset رأسي mm', 'Vertical offset mm'), r.y, 1], [L('زاوي رأسي mm/100', 'Vertical angular mm/100'), r.sy * 100, 3], [L('Offset أفقي mm', 'Horizontal offset mm'), r.z, 1], [L('زاوي أفقي mm/100', 'Horizontal angular mm/100'), r.sz * 100, 3]];
  const vert = v => {
    const s = shimStack(v);
    if (Math.abs(v) < .025) return L('لا تغيير', 'no change');
    if (v < 0) return L('أزل ', 'remove ') + n(Math.abs(v).toFixed(2)) + ' mm';
    return L('أضف ', 'add ') + n(s.parts.join(' + ')) + ' mm' + (Math.abs(s.total - v) > .026 ? ` ⚠ ${L('لا تحقق المطلوب بثلاث قطع', 'three shims cannot reach this')}` : '');
  };
  const horz = v => (Math.abs(v) < .005 ? L('لا تغيير', 'no change') : `${n(Math.abs(v).toFixed(2))} mm ${v > 0 ? L('نحو الساعة 3', 'toward 3 o’clock') : L('نحو الساعة 9', 'toward 9 o’clock')}`);
  return `<div class="card">${table([L('القياس', 'Measure'), L('القيمة', 'Value'), L('التقييم', 'Rating')], rows.map(([name, v, col]) => [name, n(sg(v, 3)), t ? badge(grade(v, t[col], t[col + 1], c.rpm > 4000)) : L('خارج نطاق الجدول', 'beyond table')]))}
    <h3>${L('التصحيح لكل قدم من الزوج', 'Correction for each foot of the pair')}</h3>${table([L('الأقدام', 'Feet'), L('رأسي (mm)', 'Vertical (mm)'), L('أفقي', 'Horizontal')], [[L('الأمامية', 'Front'), `${n(sg(r.vf))}<br>${vert(r.vf)}`, horz(r.hf)], [L('الخلفية', 'Rear'), `${n(sg(r.vr))}<br>${vert(r.vr)}`, horz(r.hr)]])}${figLive(r, c)}</div>`;
}

const NAV = [['home', 'لوحة التحكم', 'Dashboard'], ['m1', 'الأساسيات', 'Fundamentals'], ['m2', 'الأدوات', 'Tools'], ['m3', 'التدريب العملي', 'Practice'], ['calc', 'الحاسبة', 'Calculator'], ['final', 'التقييم', 'Assessment'], ['refs', 'المراجع', 'References']];
const route = () => { const h = location.hash.slice(1); return NAV.some(x => x[0] === h) ? h : 'home'; };

function render() {
  const r = route();
  document.documentElement.lang = state.lang;
  document.documentElement.dir = L('rtl', 'ltr');
  document.title = L('تدريب محاذاة الأعمدة', 'Shaft Alignment Training');
  $('#brand').textContent = L('⚙ أكاديمية محاذاة الأعمدة', '⚙ Shaft Alignment Academy');
  $('#skip').textContent = L('تخطَّ إلى المحتوى', 'Skip to content');
  $('#lang-toggle').textContent = L('English', 'العربية');
  $('#foot').textContent = L('يُحفظ تقدمك على هذا الجهاز فقط. لا تسجيل ولا خادم.', 'Progress is stored on this device only. No sign-up, no server.');
  $('#nav').innerHTML = NAV.map(([k, ar, en]) => `<a href="#${k}" ${k === r ? 'aria-current="page"' : ''}>${L(ar, en)}</a>`).join('');
  $('#app').innerHTML = MODULES[r] ? VIEWS.module(r) : VIEWS[r]();
}
function answer(id, v, ok) { state.ans[id] = { v, ok }; save(); const y = window.scrollY; render(); window.scrollTo({ top: y, behavior: 'instant' }); }
/* Accept Arabic-Indic digits, Arabic decimal separator, comma and the Unicode minus sign */
const parseNum = s => {
  const t = String(s).trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫,]/g, '.').replace(/−/g, '-');
  return t === '' ? NaN : Number(t);
};

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset, keep = () => { const y = window.scrollY; save(); render(); window.scrollTo({ top: y, behavior: 'instant' }); };
  if (d.lang) { state.lang = d.lang; save(); render(); $('#gate').hidden = true; setInert(false); $('#app').focus(); }
  else if (b.id === 'lang-toggle') { state.lang = L('en', 'ar'); keep(); }
  else if (d.q) { const q = allItems()[d.q]; answer(d.q, +d.i, +d.i === q.a); }
  else if (d.num) {
    const q = allItems()[d.num], input = document.getElementById('in-' + d.num), v = parseNum(input.value);
    if (!Number.isFinite(v)) { input.focus(); input.setAttribute('aria-invalid', 'true'); return; }
    answer(d.num, v, Math.abs(v - q.num) <= q.tol + 1e-9);
  }
  else if (d.step !== undefined) { state.step[route()] = +d.step; save(); render(); window.scrollTo(0, 0); }
  else if (d.reset) { Object.keys(state.ans).filter(k => k.startsWith(d.reset)).forEach(k => delete state.ans[k]); keep(); }
  else if (d.wipe !== undefined) { if (confirm(L('مسح كل الإجابات والتقدم؟', 'Clear all answers and progress?'))) { state.ans = {}; state.step = {}; state.calc = null; keep(); } }
  else if (d.print !== undefined) window.print();
});
document.addEventListener('input', e => {
  if (e.target.id === 'dialSlider') {
    const v = e.target.value / 100;
    $('#needle').setAttribute('transform', `rotate(${v * 360} 330 95)`);
    $('#dialVal').textContent = sg(v) + ' mm';
  }
  const form = e.target.closest('#calcForm');
  if (form) {
    state.calc = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, parseNum(v)]));
    $('#calcOut').innerHTML = calcResult(state.calc);
    if (Object.values(state.calc).every(Number.isFinite)) save();
  }
});
document.addEventListener('submit', e => e.preventDefault());
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id.startsWith('in-')) document.querySelector(`[data-num="${e.target.id.slice(3)}"]`).click();
});
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

function setInert(on) { document.querySelectorAll('body > :not(#gate):not(script):not(noscript)').forEach(el => { el.inert = on; }); }
render();
setInert(true);
$(`#gate button[data-lang="${state.lang}"]`).focus();

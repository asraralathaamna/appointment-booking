// ===================
// 1. الإعدادات والبيانات الافتراضية (قابلة للتعديل)
// ===================
const SETTINGS = {
  dayStart: "08:00",
  dayEnd: "15:00",
  breakStart: "11:00",
  breakEnd: "12:00",
  slotDurationMinutes: 20
};

const COURSES = [
  { id: "MIS232", name: "قواعد البيانات", instructorIds: ["ins1", "ins2"] },
  { id: "MIS231", name: "برمجة صفحات الويب", instructorIds: ["ins2", "ins3"] },
  { id: "MIS331", name: "تحليل وتصميم النظم", instructorIds: ["ins2", "ins1"] }
];

const INSTRUCTORS = [
  { id: "ins1", name: "د. أحمد علي", courseCountText: "عدد أيام المناقشة: 2" },
  { id: "ins2", name: "د. سارة محمود", courseCountText: "عدد أيام المناقشة: 2" },
  { id: "ins3", name: "د. محمد حسن", courseCountText: "عدد أيام المناقشة: 1" }
];

const DAYS = [
  { date: "2027-01-10", dayName: "الأحد", instructorId: "ins1" },
  { date: "2027-01-11", dayName: "الاثنين", instructorId: "ins1" },
  { date: "2027-01-12", dayName: "الثلاثاء", instructorId: "ins2" },
  { date: "2027-01-13", dayName: "الأربعاء", instructorId: "ins2" },
  { date: "2027-01-14", dayName: "الخميس", instructorId: "ins3" }
];

const STORAGE_KEY = "aqsa_appointments_v1";

// ===================
// 2. حالة التطبيق (State)
// ===================
const state = {
  step: 1,
  selectedCourse: null,
  selectedInstructor: null,
  selectedDay: null,
  selectedSlot: null,
  bookings: []
};

// ===================
// 3. دوال التخزين المحلي (localStorage + JSON)
// ===================
function loadBookings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    state.bookings = raw ? JSON.parse(raw) : [];
  } catch (e) {
    state.bookings = [];
  }
}

function saveBookings() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.bookings));
}

// ===================
// 4. دوال مساعدة للوقت والفترات
// ===================
function timeToMinutes(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(totalMinutes) {
  const h = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const m = String(totalMinutes % 60).padStart(2, "0");
  return `${h}:${m}`;
}

// توليد الفترات لليوم مع استبعاد وقت الاستراحة
function generateSlots() {
  const slots = [];
  const startMin = timeToMinutes(SETTINGS.dayStart);
  const endMin = timeToMinutes(SETTINGS.dayEnd);
  const breakStartMin = timeToMinutes(SETTINGS.breakStart);
  const breakEndMin = timeToMinutes(SETTINGS.breakEnd);
  const duration = SETTINGS.slotDurationMinutes;

  let current = startMin;
  let breakInserted = false;

  while (current < endMin) {
    const next = current + duration;

    // إذا وصلنا لبداية الاستراحة ولم نضفها بعد
    if (!breakInserted && current >= breakStartMin) {
      slots.push({ isBreak: true, label: `استراحة من ${SETTINGS.breakStart} إلى ${SETTINGS.breakEnd}` });
      breakInserted = true;
      current = breakEndMin;
      continue;
    }

    // إذا كان الوقت الحالي يقع داخل الاستراحة
    if (current >= breakStartMin && current < breakEndMin) {
      current = breakEndMin;
      continue;
    }

    // إذا كانت الفترة ستمتد داخل الاستراحة أو بعد نهاية الدوام
    if (next > breakStartMin && current < breakStartMin) {
      // تُقصر أو تُلغى حسب الحاجة (هنا نعتبر الفترة تنتهي قبل الاستراحة)
      slots.push({
        start: minutesToTime(current),
        end: minutesToTime(breakStartMin),
        label: `${minutesToTime(current)} - ${minutesToTime(breakStartMin)}`
      });
      current = breakStartMin;
      continue;
    }

    if (next > endMin) break;

    slots.push({
      start: minutesToTime(current),
      end: minutesToTime(next),
      label: `${minutesToTime(current)} - ${minutesToTime(next)}`
    });

    current = next;
  }

  return slots;
}

// ===================
// 5. التحقق من الحجز المتعارض
// ===================
function isSlotBooked(instructorId, date, start, end) {
  return state.bookings.some(b =>
    b.instructorId === instructorId &&
    b.date === date &&
    b.start === start &&
    b.end === end
  );
}

function countAvailableSlotsForDay(instructorId, date) {
  const slots = generateSlots().filter(s => !s.isBreak);
  const available = slots.filter(s => !isSlotBooked(instructorId, date, s.start, s.end));
  return available.length;
}

// ===================
// 6. التنقل بين المراحل (Stepper)
// ===================
function setStep(stepNumber) {
  state.step = stepNumber;

  document.querySelectorAll(".panel").forEach(p => p.classList.add("hidden"));
  const activePanel = document.getElementById(`panel-step-${stepNumber}`);
  if (activePanel) activePanel.classList.remove("hidden");

  document.querySelectorAll(".step").forEach(el => {
    const n = Number(el.dataset.step);
    el.classList.remove("active", "completed");
    if (n === stepNumber) el.classList.add("active");
    else if (n < stepNumber) el.classList.add("completed");
  });

  if (stepNumber === 1) renderCourses();
  if (stepNumber === 2) renderInstructors();
  if (stepNumber === 3) renderDays();
  if (stepNumber === 4) renderSlots();
}

// ===================
// 7. رسم المرحلة 1: المساقات
// ===================
function renderCourses() {
  const grid = document.getElementById("coursesGrid");
  grid.innerHTML = "";

  COURSES.forEach(course => {
    const card = document.createElement("div");
    card.className = "card";
    const insNames = course.instructorIds
      .map(id => INSTRUCTORS.find(i => i.id === id)?.name)
      .filter(Boolean)
      .join(" ، ");

    card.innerHTML = `
      <div>
        <span class="badge">${course.id}</span>
        <h3>${course.name}</h3>
        <p>د. ${insNames}</p>
      </div>
      <button class="card-btn">اختيار المساق</button>
    `;

    card.querySelector(".card-btn").addEventListener("click", () => {
      state.selectedCourse = course;
      state.selectedInstructor = null;
      state.selectedDay = null;
      state.selectedSlot = null;
      setStep(2);
    });

    grid.appendChild(card);
  });
}

// ===================
// 8. رسم المرحلة 2: المحاضرون
// ===================
function renderInstructors() {
  const grid = document.getElementById("instructorsGrid");
  const info = document.getElementById("selectedCourseInfo");
  grid.innerHTML = "";

  const course = state.selectedCourse;
  info.textContent = `المساق: ${course.name}`;

  const instructors = INSTRUCTORS.filter(i => course.instructorIds.includes(i.id));

  instructors.forEach(ins => {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div>
        <span class="badge">محاضر</span>
        <h3>${ins.name}</h3>
        <p>${ins.courseCountText}</p>
      </div>
      <button class="card-btn">اختيار المحاضر</button>
    `;

    card.querySelector(".card-btn").addEventListener("click", () => {
      state.selectedInstructor = ins;
      state.selectedDay = null;
      state.selectedSlot = null;
      setStep(3);
    });

    grid.appendChild(card);
  });
}

// ===================
// 9. رسم المرحلة 3: الأيام
// ===================
function renderDays() {
  const grid = document.getElementById("daysGrid");
  const info = document.getElementById("selectedInstructorInfo");
  grid.innerHTML = "";

  const ins = state.selectedInstructor;
  info.textContent = `${state.selectedCourse.name} - ${ins.name}`;

  const instructorDays = DAYS.filter(d => d.instructorId === ins.id);

  instructorDays.forEach(day => {
    const availableCount = countAvailableSlotsForDay(ins.id, day.date);
    const card = document.createElement("div");
    card.className = "card day-card";
    card.innerHTML = `
      <div>
        <div class="date">${day.date}</div>
        <div class="day-name">${day.dayName}</div>
        <div class="avail-count">${availableCount} فترة متاحة</div>
      </div>
    `;
    card.style.cursor = "pointer";
    card.addEventListener("click", () => {
      state.selectedDay = day;
      state.selectedSlot = null;
      setStep(4);
    });
    grid.appendChild(card);
  });
}

// ===================
// 10. رسم المرحلة 4: الفترات الزمنية
// ===================
function renderSlots() {
  const container = document.getElementById("slotsContainer");
  const info = document.getElementById("selectedDayInfo");
  const form = document.getElementById("bookingForm");
  const placeholder = document.getElementById("studentFormPlaceholder");
  const successMsg = document.getElementById("successMessage");

  successMsg.classList.add("hidden");
  form.classList.add("hidden");
  placeholder.classList.remove("hidden");

  const ins = state.selectedInstructor;
  const day = state.selectedDay;
  info.textContent = `${state.selectedCourse.name} - ${ins.name} - ${day.dayName} ${day.date}`;

  container.innerHTML = "";
  const slots = generateSlots();

  slots.forEach(slot => {
    if (slot.isBreak) {
      const breakDiv = document.createElement("div");
      breakDiv.className = "slot-break";
      breakDiv.textContent = slot.label;
      container.appendChild(breakDiv);
      return;
    }

    const booked = isSlotBooked(ins.id, day.date, slot.start, slot.end);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "slot-btn" + (booked ? " booked" : "");
    btn.disabled = booked;
    btn.innerHTML = `<strong>${slot.label}</strong><br><small>${booked ? "محجوز" : "متاح"}</small>`;

    if (!booked) {
      btn.addEventListener("click", () => selectSlot(slot, btn));
    }

    container.appendChild(btn);
  });
}

function selectSlot(slot, btnEl) {
  document.querySelectorAll(".slot-btn").forEach(b => b.classList.remove("selected"));
  btnEl.classList.add("selected");

  state.selectedSlot = slot;

  document.getElementById("selectedSlotDisplay").textContent = slot.label;
  document.getElementById("studentFormPlaceholder").classList.add("hidden");
  const form = document.getElementById("bookingForm");
  form.classList.remove("hidden");
  document.getElementById("successMessage").classList.add("hidden");
  clearFormErrors();
  form.reset();
}

// ===================
// 11. التحقق من النموذج (Validation)
// ===================
function clearFormErrors() {
  document.querySelectorAll(".error-msg").forEach(el => el.textContent = "");
  document.querySelectorAll(".form-group input").forEach(el => el.classList.remove("invalid"));
}

function showFieldError(fieldId, message) {
  const input = document.getElementById(fieldId);
  const errorEl = document.getElementById(`error-${fieldId}`);
  input.classList.add("invalid");
  errorEl.textContent = message;
}

function validateForm() {
  clearFormErrors();
  let isValid = true;

  const name = document.getElementById("studentName").value.trim();
  const studentId = document.getElementById("studentId").value.trim();
  const email = document.getElementById("studentEmail").value.trim();
  const projectTitle = document.getElementById("projectTitle").value.trim();

  // الاسم: 3-100 حرف، عربي/إنجليزي ومسافات، بدون أرقام
  const nameRegex = /^[A-Za-z\u0600-\u06FF\s]{3,100}$/;
  if (!name) {
    showFieldError("studentName", "الاسم الكامل مطلوب");
    isValid = false;
  } else if (!nameRegex.test(name)) {
    showFieldError("studentName", "الاسم يجب أن يكون 3-100 حرفاً بدون أرقام");
    isValid = false;
  }

  // الرقم الجامعي: 8 أرقام
  const idRegex = /^[0-9]{8}$/;
  if (!studentId) {
    showFieldError("studentId", "الرقم الجامعي مطلوب");
    isValid = false;
  } else if (!idRegex.test(studentId)) {
    showFieldError("studentId", "الرقم الجامعي يجب أن يتكون من 8 أرقام فقط");
    isValid = false;
  }

  // البريد الإلكتروني
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email) {
    showFieldError("studentEmail", "البريد الإلكتروني مطلوب");
    isValid = false;
  } else if (!emailRegex.test(email) || email.length > 100) {
    showFieldError("studentEmail", "أدخل بريداً إلكترونياً صحيحاً (بحد أقصى 100 حرف)");
    isValid = false;
  }

  // عنوان المشروع: 5-100 حرف
  if (!projectTitle) {
    showFieldError("projectTitle", "عنوان المشروع مطلوب");
    isValid = false;
  } else if (projectTitle.length < 5 || projectTitle.length > 100) {
    showFieldError("projectTitle", "عنوان المشروع يجب أن يكون بين 5 و 100 حرف");
    isValid = false;
  }

  return isValid;
}

// ===================
// 12. تأكيد الحجز
// ===================
function confirmBooking(e) {
  e.preventDefault();

  if (!validateForm()) return;

  const ins = state.selectedInstructor;
  const day = state.selectedDay;
  const slot = state.selectedSlot;

  // إعادة التحقق من عدم التعارض قبل الحفظ
  if (isSlotBooked(ins.id, day.date, slot.start, slot.end)) {
    showToast("عذراً، هذه الفترة تم حجزها للتو. اختر فترة أخرى.", true);
    renderSlots();
    return;
  }

  const booking = {
    id: Date.now(),
    courseId: state.selectedCourse.id,
    courseName: state.selectedCourse.name,
    instructorId: ins.id,
    instructorName: ins.name,
    date: day.date,
    dayName: day.dayName,
    start: slot.start,
    end: slot.end,
    slotLabel: slot.label,
    studentName: document.getElementById("studentName").value.trim(),
    studentId: document.getElementById("studentId").value.trim(),
    email: document.getElementById("studentEmail").value.trim(),
    projectTitle: document.getElementById("projectTitle").value.trim()
  };

  state.bookings.push(booking);
  saveBookings();

  const successMsg = document.getElementById("successMessage");
  successMsg.textContent = `تم تأكيد حجزك بنجاح! الموعد: ${slot.label} مع ${ins.name} يوم ${day.dayName} (${day.date})`;
  successMsg.classList.remove("hidden");

  document.getElementById("bookingForm").classList.add("hidden");
  document.getElementById("studentFormPlaceholder").classList.remove("hidden");

  renderSlots();
  showToast("تم حفظ الحجز بنجاح وتحديث حالة الفترة.");
}

// ===================
// 13. Toast
// ===================
function showToast(message, isError = false) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.remove("hidden", "error");
  if (isError) toast.classList.add("error");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => toast.classList.add("hidden"), 3500);
}

// ===================
// 14. ربط الأحداث والتهيئة
// ===================
document.addEventListener("DOMContentLoaded", () => {
  loadBookings();

  document.getElementById("backToCoursesBtn").addEventListener("click", () => setStep(1));
  document.getElementById("backToInstructorsBtn").addEventListener("click", () => setStep(2));
  document.getElementById("backToDaysBtn").addEventListener("click", () => setStep(3));
  document.getElementById("bookingForm").addEventListener("submit", confirmBooking);

  setStep(1);
});
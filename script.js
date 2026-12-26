(() => {
  const $ = (id) => document.getElementById(id);
  const STORAGE_KEY = "academicSpace_v1";
  const DAYS = ["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"];
  const today = new Date();
  const isoToday = () => new Date().toISOString().slice(0,10);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);

  const defaultState = {
    settings:{
      appName:"Academic Space",
      semester:"Semester 2",
      year:"2026/2027",
      major:"Pendidikan Guru Sekolah Dasar",
      campus:"Universitas Pendidikan Indonesia"
    },
    tasks:[],
    schedules:[],
    agendas:[],
    courses:[],
    notes:[],
    archives:[]
  };

  let state = loadState();
  let editing = null;
  let toastTimer;

  function loadState(){
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return saved
        ? {...defaultState,...saved,settings:{...defaultState.settings,...saved.settings}}
        : structuredClone(defaultState);
    } catch {
      return structuredClone(defaultState);
    }
  }

  function saveState(){
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    renderAll();
  }

  function esc(value=""){
    return String(value).replace(/[&<>"']/g,c=>({
      "&":"&amp;",
      "<":"&lt;",
      ">":"&gt;",
      '"':"&quot;",
      "'":"&#39;"
    }[c]));
  }

  function toast(message){
    const el=$("toast");
    el.textContent=message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>el.classList.remove("show"),2500);
  }

  function fmtDate(value){
    if(!value)return "Tanggal belum diatur";
    return new Date(value+"T00:00:00").toLocaleDateString("id-ID",{
      day:"numeric",
      month:"short",
      year:"numeric"
    });
  }

  function fmtTime(value){
    return value||"—";
  }

  function courseName(id){
    return state.courses.find(c=>c.id===id)?.name || "Tanpa mata kuliah";
  }

  function setView(view){
    document.querySelectorAll(".tab").forEach(b=>
      b.classList.toggle("active",b.dataset.view===view)
    );
    document.querySelectorAll(".view").forEach(v=>
      v.classList.toggle("active",v.id==="view-"+view)
    );
  }

  function empty(message){
    return `<p class="empty-state">${message}</p>`;
  }

  function showDialog(type,id=null){
    editing = id ? {type,id} : {type,id:null};

    const item = id
      ? (type==="task"?state.tasks:
         type==="schedule"?state.schedules:
         type==="agenda"?state.agendas:
         type==="course"?state.courses:
         state.notes).find(x=>x.id===id)
      : {};

    const titles={
      task:"Tambah tugas",
      schedule:"Tambah jadwal kuliah",
      agenda:"Tambah agenda",
      course:"Tambah mata kuliah",
      note:"Tambah catatan"
    };

    $("formTitle").textContent=id?"Edit data":titles[type];
    $("formEyebrow").textContent=id?"EDIT ITEM":"NEW ITEM";

    const courseOptions =
      `<option value="">Pilih mata kuliah (opsional)</option>`+
      state.courses.map(c=>
        `<option value="${c.id}" ${item.courseId===c.id?"selected":""}>${esc(c.name)}</option>`
      ).join("");

    const fields={
      task:`
        <label>Nama tugas
          <input name="title" required value="${esc(item.title||"")}" placeholder="Contoh: Makalah pendidikan">
        </label>
        <div class="two-col">
          <label>Mata kuliah
            <select name="courseId">${courseOptions}</select>
          </label>
          <label>Jenis tugas
            <select name="kind">
              <option value="Individu" ${item.kind==="Individu"?"selected":""}>Individu</option>
              <option value="Kelompok" ${item.kind==="Kelompok"?"selected":""}>Kelompok</option>
            </select>
          </label>
        </div>
        <div class="two-col">
          <label>Tanggal diberikan
            <input type="date" name="given" value="${item.given||isoToday()}">
          </label>
          <label>Deadline
            <input type="date" name="deadline" value="${item.deadline||""}">
          </label>
        </div>
        <label>Deskripsi / instruksi
          <textarea name="description" placeholder="Tulis detail tugas...">${esc(item.description||"")}</textarea>
        </label>
        <label>Status
          <select name="status">
            <option value="Belum selesai" ${item.status!=="Selesai"?"selected":""}>Belum selesai</option>
            <option value="Selesai" ${item.status==="Selesai"?"selected":""}>Selesai</option>
          </select>
        </label>
      `,

      schedule:`
        <label>Mata kuliah / nama kelas
          <input name="title" required value="${esc(item.title||"")}" placeholder="Nama mata kuliah">
        </label>
        <div class="two-col">
          <label>Hari
            <select name="day">
              ${DAYS.map(d=>`<option ${item.day===d?"selected":""}>${d}</option>`).join("")}
            </select>
          </label>
          <label>Ruangan
            <input name="room" value="${esc(item.room||"")}" placeholder="Contoh: Gedung A / 204">
          </label>
        </div>
        <div class="two-col">
          <label>Jam mulai
            <input type="time" name="start" value="${item.start||"08:00"}">
          </label>
          <label>Jam selesai
            <input type="time" name="end" value="${item.end||"09:40"}">
          </label>
        </div>
        <label>Dosen
          <input name="lecturer" value="${esc(item.lecturer||"")}" placeholder="Nama dosen (opsional)">
        </label>
        <label>Catatan
          <input name="description" value="${esc(item.description||"")}" placeholder="Keterangan tambahan">
        </label>
      `,

      agenda:`
        <label>Nama kegiatan
          <input name="title" required value="${esc(item.title||"")}" placeholder="Contoh: Rapat kepanitiaan">
        </label>
        <div class="two-col">
          <label>Jenis kegiatan
            <select name="kind">
              <option value="meeting" ${item.kind==="meeting"?"selected":""}>Rapat</option>
              <option value="event" ${item.kind==="event"?"selected":""}>Acara kampus</option>
              <option value="other" ${item.kind==="other"?"selected":""}>Lainnya</option>
            </select>
          </label>
          <label>Tanggal
            <input type="date" name="date" required value="${item.date||isoToday()}">
          </label>
        </div>
        <div class="two-col">
          <label>Jam mulai
            <input type="time" name="start" value="${item.start||"09:00"}">
          </label>
          <label>Jam selesai
            <input type="time" name="end" value="${item.end||""}">
          </label>
        </div>
        <label>Lokasi
          <input name="location" value="${esc(item.location||"")}" placeholder="Tempat kegiatan / tautan meeting">
        </label>
        <label>Penyelenggara
          <input name="organizer" value="${esc(item.organizer||"")}" placeholder="Organisasi / panitia">
        </label>
        <label>Keterangan
          <textarea name="description" placeholder="Catatan tambahan...">${esc(item.description||"")}</textarea>
        </label>
      `,

      course:`
        <label>Nama mata kuliah
          <input name="name" required value="${esc(item.name||"")}" placeholder="Nama mata kuliah">
        </label>
        <div class="two-col">
          <label>Kode mata kuliah
            <input name="code" value="${esc(item.code||"")}" placeholder="Opsional">
          </label>
          <label>SKS
            <input type="number" min="0" max="10" name="sks" value="${esc(item.sks||"")}" placeholder="Contoh: 2">
          </label>
        </div>
        <label>Dosen pengampu
          <input name="lecturer" value="${esc(item.lecturer||"")}" placeholder="Nama dosen">
        </label>
      `,

      note:`
        <label>Judul catatan
          <input name="title" required value="${esc(item.title||"")}" placeholder="Judul catatan">
        </label>
        <label>Mata kuliah
          <select name="courseId">${courseOptions}</select>
        </label>
        <label>Isi catatan
          <textarea name="content" required placeholder="Tulis catatanmu di sini...">${esc(item.content||"")}</textarea>
        </label>
      `
    };

    $("formFields").innerHTML=fields[type];
    $("formDialog").showModal();
  }

  function closeDialog(){
    $("formDialog").close();
    editing=null;
  }

  $("itemForm").addEventListener("submit",e=>{
    e.preventDefault();
    if(!editing)return;

    const type=editing.type;
    const data=Object.fromEntries(new FormData(e.currentTarget).entries());

    let collection=
      type==="task"?state.tasks:
      type==="schedule"?state.schedules:
      type==="agenda"?state.agendas:
      type==="course"?state.courses:
      state.notes;

    if(type==="task"&&!data.deadline)data.deadline="";
    if(type==="task"&&data.status==="Selesai")data.completedAt=isoToday();

    const record={
      ...data,
      id:editing.id||uid(),
      ...(editing.id?collection.find(x=>x.id===editing.id):{}),
      ...data,
      updatedAt:new Date().toISOString()
    };

    if(editing.id){
      const index=collection.findIndex(x=>x.id===editing.id);
      if(index>=0)collection[index]=record;
    }else{
      collection.push(record);
    }

    saveState();
    closeDialog();
    toast("Data berhasil disimpan ♡");
  });

  function removeItem(type,id){
    if(!confirm("Hapus data ini?"))return;

    const key=
      type==="task"?"tasks":
      type==="schedule"?"schedules":
      type==="agenda"?"agendas":
      type==="course"?"courses":
      "notes";

    state[key]=state[key].filter(x=>x.id!==id);
    saveState();
    toast("Data dihapus.");
  }

  function taskCard(t){
    const overdue=t.deadline&&t.deadline<isoToday()&&t.status!=="Selesai";

    return `
      <article class="task-card">
        <div class="item-main">
          <p class="item-title">${esc(t.title)}</p>
          <div class="item-meta">
            ${esc(courseName(t.courseId))} · ${esc(t.kind||"Individu")}
            <br>Deadline: ${fmtDate(t.deadline)}
          </div>
          <span class="tag ${t.status==="Selesai"?"green":overdue?"orange":""}">
            ${t.status==="Selesai"?"Selesai":overdue?"Terlambat":"Belum selesai"}
          </span>
          ${t.description?`<p class="item-meta">${esc(t.description)}</p>`:""}
        </div>
        <div class="item-actions">
          ${t.status==="Selesai"
            ? `<button class="mini-button" data-action="toggle-task" data-id="${t.id}">↶ Buka lagi</button>`
            : `<button class="mini-button check-button" data-action="toggle-task" data-id="${t.id}">✓ Selesai</button>`
          }
          <button class="mini-button" data-action="edit-task" data-id="${t.id}">Edit</button>
          <button class="mini-button" data-action="delete-task" data-id="${t.id}">Hapus</button>
        </div>
      </article>
    `;
  }

  function renderTasks(){
    const filter=$("taskFilter").value;
    const course=$("taskCourseFilter").value;

    let list=[...state.tasks].filter(t=>
      (filter==="all"||
       (filter==="active"&&t.status!=="Selesai")||
       (filter==="done"&&t.status==="Selesai")||
       (filter==="individual"&&t.kind==="Individu")||
       (filter==="group"&&t.kind==="Kelompok"))&&
      (course==="all"||t.courseId===course)
    );

    list.sort((a,b)=>
      (a.deadline||"9999").localeCompare(b.deadline||"9999")
    );

    $("taskList").innerHTML=list.length
      ?list.map(taskCard).join("")
      :empty("Tidak ada tugas pada pilihan ini.");
  }

  function renderSchedules(){
    const list=[...state.schedules].sort((a,b)=>
      DAYS.indexOf(a.day)-DAYS.indexOf(b.day)||
      (a.start||"").localeCompare(b.start||"")
    );

    $("scheduleList").innerHTML=list.length
      ?list.map(s=>`
        <article class="schedule-card">
          <div>
            <div class="schedule-time">${fmtTime(s.start)}–${fmtTime(s.end)}</div>
            <div class="schedule-day">${esc(s.day)}</div>
          </div>
          <div class="item-main">
            <p class="item-title">${esc(s.title)}</p>
            <div class="item-meta">
              ${esc(s.room||"Ruangan belum diisi")}
              ${s.lecturer?" · "+esc(s.lecturer):""}
              ${s.description?"<br>"+esc(s.description):""}
            </div>
          </div>
          <div class="item-actions">
            <button class="mini-button" data-action="edit-schedule" data-id="${s.id}">Edit</button>
            <button class="mini-button" data-action="delete-schedule" data-id="${s.id}">Hapus</button>
          </div>
        </article>
      `).join("")
      :empty("Belum ada jadwal kuliah. Kamu bisa menambahkannya nanti setelah jadwal semester tersedia.");
  }

  function renderAgendas(){
    const filter=$("agendaFilter").value;

    const list=[...state.agendas]
      .filter(a=>filter==="all"||a.kind===filter)
      .sort((a,b)=>(a.date||"").localeCompare(b.date||""));

    $("agendaList").innerHTML=list.length
      ?list.map(a=>`
        <article class="agenda-card">
          <div class="item-main">
            <p class="item-title">${esc(a.title)}</p>
            <div class="item-meta">
              ${fmtDate(a.date)} · ${fmtTime(a.start)}${a.end?"–"+a.end:""}
              <br>${esc(a.location||"Lokasi belum diisi")}
              ${a.organizer?" · "+esc(a.organizer):""}
            </div>
            <span class="tag">
              ${a.kind==="meeting"?"Rapat":a.kind==="event"?"Acara kampus":"Lainnya"}
            </span>
            ${a.description?`<p class="item-meta">${esc(a.description)}</p>`:""}
          </div>
          <div class="item-actions">
            <button class="mini-button" data-action="edit-agenda" data-id="${a.id}">Edit</button>
            <button class="mini-button" data-action="delete-agenda" data-id="${a.id}">Hapus</button>
          </div>
        </article>
      `).join("")
      :empty("Belum ada agenda pada pilihan ini.");
  }

  function renderCourses(){
    $("courseList").innerHTML=state.courses.length
      ?state.courses.map(c=>`
        <article class="course-card">
          <h3>${esc(c.name)}</h3>
          <div class="item-meta">
            ${c.code?esc(c.code)+" · ":""}
            ${c.sks?esc(c.sks)+" SKS":"SKS belum diisi"}
            <br>${esc(c.lecturer||"Dosen belum diisi")}
          </div>
          <div class="item-actions" style="margin-top:12px">
            <button class="mini-button" data-action="edit-course" data-id="${c.id}">Edit</button>
            <button class="mini-button" data-action="delete-course" data-id="${c.id}">Hapus</button>
          </div>
        </article>
      `).join("")
      :empty("Belum ada mata kuliah. Tambahkan sendiri saat daftar semester sudah tersedia.");
  }

  function renderNotes(){
    $("noteList").innerHTML=state.notes.length
      ?state.notes.map(n=>`
        <article class="note-card">
          <h3>${esc(n.title)}</h3>
          <span class="tag">${esc(courseName(n.courseId))}</span>
          <p>${esc(n.content)}</p>
          <div class="item-actions">
            <button class="mini-button" data-action="edit-note" data-id="${n.id}">Edit</button>
            <button class="mini-button" data-action="delete-note" data-id="${n.id}">Hapus</button>
          </div>
        </article>
      `).join("")
      :empty("Belum ada catatan kuliah.");
  }

  function renderDashboard(){
    const active=state.tasks.filter(t=>t.status!=="Selesai");
    const done=state.tasks.length-active.length;
    const percent=state.tasks.length
      ?Math.round(done/state.tasks.length*100)
      :0;

    $("taskCount").textContent=state.tasks.length;
    $("doneCount").textContent=done;

    const upcoming=[
      ...state.agendas.filter(a=>a.date>=isoToday()),
      ...state.tasks
        .filter(t=>t.status!=="Selesai"&&t.deadline>=isoToday())
        .map(t=>({title:t.title,date:t.deadline,kind:"deadline"}))
    ].sort((a,b)=>a.date.localeCompare(b.date));

    $("upcomingCount").textContent=upcoming.length;
    $("progressBar").style.width=percent+"%";
    $("progressText").textContent=percent+"%";

    $("progressCaption").textContent=state.tasks.length
      ?`${done} dari ${state.tasks.length} tugas sudah selesai.`
      :"Belum ada tugas. Tambahkan tugas pertamamu, yuk!";

    $("upcomingList").innerHTML=upcoming.length
      ?upcoming.slice(0,4).map(a=>`
        <div class="compact-entry">
          <strong>${esc(a.title)}</strong>
          <small>
            ${fmtDate(a.date)} ·
            ${a.kind==="deadline"?"Deadline tugas":a.kind==="meeting"?"Rapat":a.kind==="event"?"Acara kampus":"Agenda"}
          </small>
        </div>
      `).join("")
      :empty("Belum ada agenda terdekat.");

    const attention=[...state.tasks]
      .filter(t=>t.status!=="Selesai")
      .sort((a,b)=>(a.deadline||"9999").localeCompare(b.deadline||"9999"))
      .slice(0,4);

    $("dashboardTasks").innerHTML=attention.length
      ?attention.map(t=>`
        <div class="compact-entry">
          <strong>${esc(t.title)}</strong>
          <small>${esc(courseName(t.courseId))} · Deadline ${fmtDate(t.deadline)}</small>
        </div>
      `).join("")
      :empty("Semua tugas sudah selesai atau belum ada tugas.");
  }

  function renderSettings(){
    $("activeSemesterLabel").textContent=
      `${state.settings.semester} · ${state.settings.year}`;

    $("settingAppName").value=state.settings.appName;
    $("settingSemester").value=state.settings.semester;
    $("settingYear").value=state.settings.year;
    $("settingMajor").value=state.settings.major;
    $("settingCampus").value=state.settings.campus;

    $("archiveList").innerHTML=state.archives.length
      ?state.archives.map((a,i)=>`
        <div class="compact-entry">
          <strong>${esc(a.settings.semester)} · ${esc(a.settings.year)}</strong>
          <small>
            ${a.tasks.length} tugas ·
            ${a.schedules.length} jadwal ·
            ${a.agendas.length} agenda
          </small>
          <button class="mini-button" data-action="restore-archive" data-id="${i}">
            Pulihkan arsip
          </button>
        </div>
      `).join("")
      :empty("Belum ada arsip semester.");
  }

  function renderAll(){
    $("taskCourseFilter").innerHTML=
      '<option value="all">Semua mata kuliah</option>'+
      state.courses.map(c=>
        `<option value="${c.id}">${esc(c.name)}</option>`
      ).join("");

    renderTasks();
    renderSchedules();
    renderAgendas();
    renderCourses();
    renderNotes();
    renderDashboard();
    renderSettings();
  }

  document.addEventListener("click",e=>{
    const tab=e.target.closest(".tab");
    if(tab){
      setView(tab.dataset.view);
      return;
    }

    const go=e.target.closest("[data-go]");
    if(go){
      setView(go.dataset.go);
      return;
    }

    const btn=e.target.closest("[data-action]");
    if(!btn)return;

    const [action,id]=[btn.dataset.action,btn.dataset.id];

    if(action==="toggle-task"){
      const t=state.tasks.find(x=>x.id===id);
      if(t)t.status=t.status==="Selesai"?"Belum selesai":"Selesai";
      saveState();
    }
    else if(action.startsWith("edit-")){
      showDialog(action.slice(5),id);
    }
    else if(action.startsWith("delete-")){
      removeItem(action.slice(7),id);
    }
    else if(action==="restore-archive"){
      restoreArchive(Number(id));
    }
  });

  $("addTaskBtn").onclick=()=>showDialog("task");
  $("addScheduleBtn").onclick=()=>showDialog("schedule");
  $("addAgendaBtn").onclick=()=>showDialog("agenda");
  $("addCourseBtn").onclick=()=>showDialog("course");
  $("addNoteBtn").onclick=()=>showDialog("note");

  $("quickAddBtn").onclick=()=>{
    const choice=prompt("Mau menambahkan apa? Ketik: tugas, jadwal, agenda, matkul, atau catatan");
    
const map = {
  tugas: "task",
  jadwal: "schedule",
  agenda: "agenda",
  matkul: "course",
  catatan: "note"
};

const type = map[(choice || "").trim().toLowerCase()];

if (!type) {
  if (choice) toast("Pilihan tidak dikenali. Coba lagi.");
  return;
}

showDialog(type);
};

// Membuka dan menutup form
$("closeDialog").onclick = closeDialog;
$("cancelForm").onclick = closeDialog;

// Filter tugas dan agenda
$("taskFilter").addEventListener("change", renderTasks);
$("taskCourseFilter").addEventListener("change", renderTasks);
$("agendaFilter").addEventListener("change", renderAgendas);

// Pengaturan semester
$("semesterSettingsBtn").onclick = () => setView("settings");

$("saveSettingsBtn").onclick = () => {
  state.settings.appName = $("settingAppName").value.trim() || "Academic Space";
  state.settings.semester = $("settingSemester").value.trim() || "Semester 2";
  state.settings.year = $("settingYear").value.trim() || "2026/2027";
  state.settings.major = $("settingMajor").value.trim();
  state.settings.campus = $("settingCampus").value.trim();

  saveState();
  toast("Pengaturan berhasil disimpan ♡");
};

// Arsip semester
function restoreArchive(index) {
  const archive = state.archives[index];

  if (!archive) return;

  if (!confirm("Pulihkan arsip semester ini? Data aktif saat ini akan digantikan.")) return;

  state.settings = archive.settings;
  state.tasks = archive.tasks || [];
  state.schedules = archive.schedules || [];
  state.agendas = archive.agendas || [];
  state.courses = archive.courses || [];
  state.notes = archive.notes || [];

  state.archives.splice(index, 1);

  saveState();
  toast("Arsip berhasil dipulihkan ♡");
}

$("archiveSemesterBtn").onclick = () => {
  if (!confirm("Arsipkan semester aktif dan mulai semester baru?")) return;

  state.archives.push({
    settings: { ...state.settings },
    tasks: [...state.tasks],
    schedules: [...state.schedules],
    agendas: [...state.agendas],
    courses: [...state.courses],
    notes: [...state.notes]
  });

  state.tasks = [];
  state.schedules = [];
  state.agendas = [];
  state.courses = [];
  state.notes = [];

  saveState();
  toast("Semester berhasil diarsipkan ♡");
};

// Ekspor cadangan data
$("exportBtn").onclick = () => {
  const data = JSON.stringify(state, null, 2);
  const blob = new Blob([data], {
    type: "application/json"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "academic-space-backup.json";
  link.click();

  URL.revokeObjectURL(url);
  toast("Cadangan data berhasil dibuat ♡");
};

// Impor cadangan data
$("importFile").addEventListener("change", async e => {
  const file = e.target.files[0];
  if (!file) return;

  try {
    const imported = JSON.parse(await file.text());

    if (!imported || typeof imported !== "object") {
      throw new Error("Format tidak valid");
    }

    if (!confirm("Impor cadangan akan mengganti data aplikasi saat ini. Lanjutkan?")) {
      e.target.value = "";
      return;
    }

    state = {
      ...defaultState,
      ...imported,
      settings: {
        ...defaultState.settings,
        ...(imported.settings || {})
      },
      tasks: imported.tasks || [],
      schedules: imported.schedules || [],
      agendas: imported.agendas || [],
      courses: imported.courses || [],
      notes: imported.notes || [],
      archives: imported.archives || []
    };

    saveState();
    toast("Cadangan berhasil diimpor ♡");

  } catch (error) {
    alert("File cadangan tidak valid atau tidak bisa dibaca.");
  }

  e.target.value = "";
});

// Notifikasi
$("notifyBtn").onclick = async () => {
  if (!("Notification" in window)) {
    toast("Browser tidak mendukung notifikasi.");
    return;
  }

  const permission = await Notification.requestPermission();

  if (permission === "granted") {
    new Notification("Academic Space", {
      body: "Notifikasi berhasil diaktifkan ♡"
    });
  } else {
    toast("Izin notifikasi belum diberikan.");
  }
};

// Tanggal pada halaman utama
$("todayLabel").textContent = new Date().toLocaleDateString("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric"
}).toUpperCase();

// Menampilkan aplikasi
renderAll();
setView("dashboard");

})();

  

const KEY = 'cc_appointments';
const STATUS = { pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', cancelled: 'Đã hủy' };

const getData = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const saveData = (list) => localStorage.setItem(KEY, JSON.stringify(list));
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = (n) => String(n).padStart(2, '0');
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; };

/* Mã lịch hẹn: CC-[4 số ngẫu nhiên]-[ddMMyyyy] */
function generateCode() {
  const d = new Date();
  const dmy = `${pad(d.getDate())}${pad(d.getMonth()+1)}${d.getFullYear()}`;
  const list = getData();
  let code;
  do { code = `CC-${Math.floor(1000 + Math.random() * 9000)}-${dmy}`; }
  while (list.some(a => a.code === code));
  return code;
}

/* ================= TRANG ĐẶT LỊCH ================= */
const form = document.getElementById('bookingForm');
if (form) {
  const dateInput = document.getElementById('date');
  dateInput.min = todayStr();
  const modal = document.getElementById('modal');
  const PHONE_RE = /^0\d{9}$/;
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const setErr = (id, msg) => {
    document.getElementById(id).classList.toggle('invalid', !!msg);
    document.getElementById('err-' + id).textContent = msg;
    return !msg;
  };
  const v = (id) => document.getElementById(id).value.trim();

  function validate() {
    let ok = true;
    ok = setErr('fullname', v('fullname') ? '' : 'Vui lòng nhập họ tên.') && ok;
    ok = setErr('phone', !v('phone') ? 'Vui lòng nhập số điện thoại.'
      : !PHONE_RE.test(v('phone')) ? 'SĐT phải gồm 10 chữ số, bắt đầu bằng số 0.' : '') && ok;
    ok = setErr('email', !v('email') ? 'Vui lòng nhập email.'
      : !EMAIL_RE.test(v('email')) ? 'Email không hợp lệ.' : '') && ok;
    ok = setErr('dept', v('dept') ? '' : 'Vui lòng chọn khoa khám.') && ok;
    ok = setErr('date', !v('date') ? 'Vui lòng chọn ngày khám.'
      : v('date') < todayStr() ? 'Không được chọn ngày trong quá khứ.' : '') && ok;
    ok = setErr('slot', v('slot') ? '' : 'Vui lòng chọn khung giờ.') && ok;
    ok = setErr('symptoms', v('symptoms') ? '' : 'Vui lòng mô tả triệu chứng.') && ok;
    return ok;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validate()) return;
    const item = {
      code: generateCode(),
      fullname: v('fullname'), phone: v('phone'), email: v('email'),
      dept: v('dept'), date: v('date'), slot: v('slot'), symptoms: v('symptoms'),
      status: 'pending', createdAt: new Date().toISOString()
    };
    const list = getData(); list.push(item); saveData(list);
    document.getElementById('modalCode').textContent = item.code;
    modal.classList.add('show');
    form.reset();
  });

  document.getElementById('closeModal').addEventListener('click', () => modal.classList.remove('show'));
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('show'); });
}

/* ================= TRANG QUẢN LÝ ================= */
const tbody = document.getElementById('tbody');
if (tbody) {
  const searchInput = document.getElementById('search');
  const sortSelect = document.getElementById('sort');
  const stamp = (a) => `${a.date} ${a.slot.startsWith('S') ? '08' : '13'}`;
  const fmtDate = (s) => s.split('-').reverse().join('/');

  function updateStats() {
    const all = getData();
    document.getElementById('st-all').textContent = all.length;
    ['pending','confirmed','cancelled'].forEach(k => document.getElementById('st-' + k).textContent = all.filter(a => a.status === k).length);
  }

  function render() {
    updateStats();
    const q = searchInput.value.trim().toLowerCase();
    let list = getData().filter(a => !q || a.phone.includes(q) || a.code.toLowerCase().includes(q));
    list.sort((a, b) => sortSelect.value === 'asc'
      ? stamp(a).localeCompare(stamp(b)) : stamp(b).localeCompare(stamp(a)));

    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty">Không có lịch hẹn nào.</td></tr>';
      return;
    }
    tbody.innerHTML = list.map(a => `
      <tr>
        <td><b>${esc(a.code)}</b></td>
        <td>${esc(a.fullname)}</td>
        <td>${esc(a.phone)}</td>
        <td>${esc(a.dept)}</td>
        <td>${fmtDate(a.date)}<br><small>${esc(a.slot)}</small></td>
        <td><span class="badge ${a.status}">${STATUS[a.status]}</span></td>
        <td>${a.status === 'pending'
          ? `<button class="btn-ok" data-code="${esc(a.code)}" data-st="confirmed">Xác nhận</button>
             <button class="btn-no" data-code="${esc(a.code)}" data-st="cancelled">Hủy</button>` : '—'}</td>
      </tr>`).join('');
  }

  tbody.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-code]');
    if (!btn) return;
    const list = getData();
    const item = list.find(a => a.code === btn.dataset.code);
    if (item) { item.status = btn.dataset.st; saveData(list); render(); }
  });
  searchInput.addEventListener('input', render);
  sortSelect.addEventListener('change', render);
  render();
}
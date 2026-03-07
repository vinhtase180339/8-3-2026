/* ============================================================
   FIREBASE CONFIG
============================================================ */
const firebaseConfig = {
    apiKey: "AIzaSyCN6zWTlx48eNLKTpqOAnfQkCmTVm0skX0",
    authDomain: "minigametest-52588.firebaseapp.com",
    projectId: "minigametest-52588",
};
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();


/* ============================================================
   PETAL ANIMATION
============================================================ */
(function () {
    const canvas = document.getElementById('petals-canvas');
    const ctx = canvas.getContext('2d');
    let petals = [];
    let W, H;

    function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
    resize();
    window.addEventListener('resize', resize);

    function randomBetween(a, b) { return a + Math.random() * (b - a); }
    function spawnPetal() {
        petals.push({
            x: randomBetween(0, W), y: -20,
            size: randomBetween(5, 11), speedY: randomBetween(0.8, 2.2),
            speedX: randomBetween(-0.6, 0.6), angle: randomBetween(0, Math.PI * 2),
            spin: randomBetween(-0.025, 0.025), opacity: randomBetween(0.3, 0.65),
            hue: randomBetween(330, 355),
        });
    }
    function drawPetal(p) {
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.angle); ctx.globalAlpha = p.opacity;
        ctx.beginPath(); ctx.ellipse(0, 0, p.size * 0.55, p.size, 0, 0, Math.PI * 2);
        ctx.fillStyle = `hsl(${p.hue}, 90%, 78%)`; ctx.fill(); ctx.restore();
    }
    let frame = 0;
    function loop() {
        ctx.clearRect(0, 0, W, H); frame++;
        if (frame % 18 === 0 && petals.length < 42) spawnPetal();
        petals = petals.filter(p => p.y < H + 30);
        petals.forEach(p => {
            p.y += p.speedY; p.x += p.speedX + Math.sin(p.y * 0.015) * 0.3; p.angle += p.spin;
            drawPetal(p);
        });
        requestAnimationFrame(loop);
    }
    loop();
})();


/* ============================================================
   STATS
============================================================ */
function updateStats() {
    db.collection("withdrawals").get().then(s => document.getElementById('totalCount').textContent = s.size);
    db.collection("withdrawals").where("status", "==", "completed").get().then(s => document.getElementById('paidCount').textContent = s.size);
    db.collection("withdrawals").where("status", "==", "pending").get().then(s => document.getElementById('pendingCount').textContent = s.size);
}
updateStats();


/* ============================================================
   GAME STATUS
============================================================ */
db.collection("stats").doc("summary").onSnapshot(doc => {
    const statusEl = document.getElementById('gameStatusText');
    if (!statusEl) return;
    if (!doc.exists) { statusEl.textContent = 'Chưa có dữ liệu (0/5 lượt)'; return; }
    const data = doc.data();
    const winners = data.winners || 0;
    const remaining = Math.max(0, 5 - winners);
    if (winners === 0) statusEl.innerHTML = `✨ Sẵn sàng — Chưa ai bốc lộc`;
    else if (winners >= 5) statusEl.innerHTML = `🔒 Đã đủ 5/5 lượt — Vòng này kết thúc`;
    else statusEl.innerHTML = `🎀 Đang chạy — ${winners}/5 lượt đã bốc · Còn lại ${remaining} lượt`;
});


/* ============================================================
   RESET GAME
============================================================ */
async function confirmResetGame() {
    const step1 = await Swal.fire({
        position: 'center',
        title: '<span style="color:#e8194a;font-family:\'Cormorant Garamond\',serif;font-size:1.8rem;">⚠️ Reset Vòng Rút Lộc?</span>',
        html: `<div style="text-align:center;line-height:1.8;font-size:14px;color:rgba(253,234,234,.75);">
                Thao tác này sẽ:<br>
                <b style="color:#ff6691;">① Xóa thứ tự giải đã xáo</b> (vòng mới sẽ xáo lại ngẫu nhiên)<br>
                <b style="color:#ff6691;">② Đặt lại số lượt về 0</b><br>
                <b style="color:#ff6691;">③ Reset trạng thái "used" của tất cả mã code</b><br><br>
                <span style="font-size:12px;color:rgba(253,234,234,.45);">⚡ Lịch sử giao dịch sẽ <u>không bị xóa</u>.</span>
               </div>`,
        showCancelButton: true, confirmButtonText: 'Tiếp tục →', cancelButtonText: 'Hủy',
        confirmButtonColor: '#e8194a', cancelButtonColor: 'rgba(212,168,75,.4)',
        background: '#2a0a14', color: '#fdeaea', backdrop: 'rgba(0,0,0,0.7)',
    });
    if (!step1.isConfirmed) return;

    const step2 = await Swal.fire({
        position: 'center', title: 'Xác nhận lần cuối',
        html: `<p style="color:rgba(253,234,234,.75);font-size:14px;">Bạn chắc chắn muốn <b style="color:#e8194a;">reset toàn bộ vòng rút lộc</b> và cho phép tất cả mã bốc lại không?</p>`,
        icon: 'warning', iconColor: '#e8194a', showCancelButton: true,
        confirmButtonText: '✅ Đồng ý, Reset ngay!', cancelButtonText: '❌ Hủy bỏ',
        confirmButtonColor: '#e8194a', cancelButtonColor: 'rgba(255,255,255,.1)',
        background: '#2a0a14', color: '#fdeaea', reverseButtons: true,
    });
    if (!step2.isConfirmed) return;

    Swal.fire({ position: 'center', title: 'Đang reset...', html: '<p style="color:rgba(253,234,234,.65);font-size:13px;">Vui lòng chờ trong giây lát 🌸</p>', allowOutsideClick: false, showConfirmButton: false, background: '#2a0a14', color: '#fdeaea', didOpen: () => Swal.showLoading() });

    try {
        await db.collection("stats").doc("summary").set({ winners: 0, shuffledRewards: firebase.firestore.FieldValue.delete() }, { merge: true });
        const codesSnap = await db.collection("codes").get();
        const batch = db.batch();
        codesSnap.forEach(doc => {
            batch.update(doc.ref, {
                used: firebase.firestore.FieldValue.delete(),
                money: firebase.firestore.FieldValue.delete(),
                reward: firebase.firestore.FieldValue.delete(),
                name: firebase.firestore.FieldValue.delete(),
                message: firebase.firestore.FieldValue.delete(),
                time: firebase.firestore.FieldValue.delete(),
                isWithdrawn: firebase.firestore.FieldValue.delete(),
            });
        });
        await batch.commit();
        Swal.fire({ position: 'center', title: 'Reset thành công! 🎉', html: `<p style="color:rgba(253,234,234,.75);font-size:14px;">Vòng rút lộc mới đã sẵn sàng.<br>Tất cả <b style="color:#d4a84b;">${codesSnap.size} mã</b> đã được kích hoạt lại.</p>`, icon: 'success', iconColor: '#1db87a', confirmButtonColor: '#d4a84b', timer: 3000, timerProgressBar: true, background: '#2a0a14', color: '#fdeaea' });
        updateStats();
    } catch (err) {
        Swal.fire({ position: 'center', title: 'Lỗi!', text: err.message, icon: 'error', background: '#2a0a14', color: '#fdeaea' });
    }
}


/* ============================================================
   REALTIME LISTENER — pending
============================================================ */
db.collection("withdrawals").where("status", "==", "pending").onSnapshot(snap => {
    const list = document.getElementById("adminList");
    document.getElementById('pendingCount').textContent = snap.size;
    list.innerHTML = "";
    if (snap.empty) {
        list.innerHTML = `<div class="empty-msg"><h2>🎉 Tuyệt vời!</h2><p>Không còn yêu cầu nào đang chờ xử lý. Nghỉ ngơi thôi!</p></div>`;
        return;
    }
    snap.forEach(doc => {
        const data = doc.data();
        const qrUrl = `https://img.vietqr.io/image/${data.bank}-${data.account}-compact2.png?amount=${data.amount}&addInfo=Chuc_Mung_8_3_${data.code}`;
        list.innerHTML += `
            <div class="card">
                <div class="qr-container">
                    <img src="${qrUrl}" class="qr-img" alt="Quét mã chuyển khoản">
                    <p class="qr-label">Quét mã tại đây</p>
                </div>
                <div class="info">
                    <p>👤 <span class="user-tag">Mã: ${data.code}</span></p>
                    <p>🏦 <span class="bank-tag">${data.bank.toUpperCase()}</span></p>
                    <p><span class="stk">${data.account}</span></p>
                    <p><span class="amount">${Number(data.amount).toLocaleString('vi-VN')} VNĐ</span></p>
                </div>
                <button class="btn-done" onclick="markDone('${doc.id}', '${data.code}')">
                    <span>Đã chuyển</span>
                    <small>(Bấm để ẩn yêu cầu)</small>
                </button>
            </div>`;
    });
});


/* ============================================================
   SEARCH FILTER (pending)
============================================================ */
document.getElementById('searchInput').addEventListener('input', function () {
    const q = this.value.trim().toLowerCase();
    document.querySelectorAll('.card').forEach(card => {
        card.style.display = card.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
});


/* ============================================================
   MARK DONE
============================================================ */
async function markDone(id, userCode) {
    const result = await Swal.fire({
        position: 'center', title: 'Xác nhận chuyển khoản?',
        text: `Bạn đã thực hiện chuyển tiền thành công cho mã ${userCode} chưa?`,
        icon: 'question', iconColor: '#e8194a', showCancelButton: true,
        confirmButtonColor: '#1db87a', cancelButtonColor: '#e8194a',
        confirmButtonText: 'Đã chuyển xong', cancelButtonText: 'Chưa, quay lại',
        reverseButtons: true, background: '#2a0a14', color: '#fdeaea', backdrop: 'rgba(0,0,0,0.6)',
    });
    if (!result.isConfirmed) return;
    try {
        Swal.fire({ position: 'center', title: 'Đang cập nhật...', allowOutsideClick: false, background: '#2a0a14', color: '#fdeaea', didOpen: () => Swal.showLoading() });
        await db.collection("withdrawals").doc(id).update({ status: "completed", processedAt: firebase.firestore.FieldValue.serverTimestamp() });
        if (userCode) await db.collection("codes").doc(userCode).update({ money: 0 });
        updateStats();
        Swal.fire({ position: 'center', title: 'Thành công! 🌸', text: 'Lệnh đã được duyệt và thông báo đã gửi tới khách.', icon: 'success', timer: 1500, showConfirmButton: false, background: '#2a0a14', color: '#fdeaea' });
    } catch (error) {
        Swal.fire({ position: 'center', title: 'Lỗi hệ thống!', text: error.message, icon: 'error', background: '#2a0a14', color: '#fdeaea' });
    }
}


/* ============================================================
   HISTORY — state
============================================================ */
let historyAllRows = [];
let historyFiltered = [];
let historyPage = 1;
const HISTORY_PER_PAGE = 10;
const historyRawData = {};

// Cache dữ liệu từ codes collection (name, message, time)
const codesCache = {};
db.collection("codes").get().then(snap => {
    snap.forEach(doc => { codesCache[doc.id] = doc.data(); });
});


/* ============================================================
   FORMAT TIME
============================================================ */
function formatTime(ts) {
    if (!ts) return '—';
    let d;
    if (ts.toDate) d = ts.toDate();
    else if (ts.seconds) d = new Date(ts.seconds * 1000);
    else d = new Date(ts);
    return d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatTimeFull(ts) {
    if (!ts) return '—';
    let d;
    if (ts.toDate) d = ts.toDate();
    else if (ts.seconds) d = new Date(ts.seconds * 1000);
    else d = new Date(ts);
    return d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}


/* ============================================================
   MERGE CODE DATA
============================================================ */
function mergeCodeData(row) {
    const code = codesCache[row.code] || {};
    return { ...row, recipientName: code.name || '—', message: code.message || '—', drawTime: code.time || null };
}


/* ============================================================
   HISTORY — render table
============================================================ */
function renderHistoryTable() {
    const tbody = document.getElementById('historyBody');
    const totalEl = document.getElementById('historyTotal');

    if (historyFiltered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="history-empty">🌸 Chưa có giao dịch nào được hoàn thành.</td></tr>`;
        totalEl.innerHTML = '';
        document.getElementById('pagination').innerHTML = '';
        return;
    }

    const totalAmount = historyFiltered.reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const totalPages = Math.ceil(historyFiltered.length / HISTORY_PER_PAGE);
    if (historyPage > totalPages) historyPage = totalPages;
    const start = (historyPage - 1) * HISTORY_PER_PAGE;
    const pageRows = historyFiltered.slice(start, start + HISTORY_PER_PAGE);

    tbody.innerHTML = pageRows.map((row, i) => {
        const r = mergeCodeData(row);
        return `
        <tr style="animation-delay:${i * 0.04}s">
            <td>${start + i + 1}</td>
            <td><span class="td-code">${r.code || '—'}</span></td>
            <td><span class="td-bank">${(r.bank || '').toUpperCase()}</span></td>
            <td><span class="td-account">${r.account || '—'}</span></td>
            <td><span class="td-amount">${Number(r.amount || 0).toLocaleString('vi-VN')} ₫</span></td>
            <td><span class="td-time">${formatTime(r.processedAt || r.createdAt)}</span></td>
            <td><span class="status paid">✓ Hoàn thành</span></td>
            <td>
                <button class="btn-print-pdf" onclick="triggerPDF('${r.id}')" title="Xuất phiếu xác nhận PDF">
                    <span>🖨 PDF</span>
                </button>
            </td>
        </tr>`;
    }).join('');

    totalEl.innerHTML = `Tổng cộng <strong>${historyFiltered.length}</strong> giao dịch &nbsp;|&nbsp; Tổng tiền đã chuyển: <strong>${totalAmount.toLocaleString('vi-VN')} ₫</strong>`;
    renderPagination(totalPages);
}


/* ============================================================
   PDF ĐƠN LẺ — triggerPDF + exportSinglePDF
============================================================ */
function triggerPDF(docId) {
    const raw = historyRawData[docId];
    if (!raw) {
        Swal.fire({ position: 'center', title: 'Không tìm thấy dữ liệu', icon: 'error', background: '#2a0a14', color: '#fdeaea' });
        return;
    }
    try {
        exportSinglePDF(mergeCodeData(raw));
    } catch (e) {
        Swal.fire({ position: 'center', title: 'Lỗi tạo PDF', text: e.message, icon: 'error', background: '#2a0a14', color: '#fdeaea' });
    }
}

function exportSinglePDF(r) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    const amount = Number(r.amount || 0);

    // Màu sắc
    const pink = [255, 183, 178];
    const pinkDeep = [180, 80, 90];
    const gold = [180, 140, 60];
    const dark = [60, 30, 30];
    const muted = [130, 100, 100];
    const green = [30, 140, 100];
    const white = [255, 255, 255];

    // ── Nền trắng ──
    doc.setFillColor(...white);
    doc.rect(0, 0, W, H, 'F');

    // ── Header hồng ──
    doc.setFillColor(...pink);
    doc.rect(0, 0, W, 38, 'F');

    // Logo
    doc.setFillColor(...white);
    doc.circle(W / 2, 18, 12, 'F');
    doc.setFontSize(7); doc.setFont('helvetica', 'bold'); doc.setTextColor(...pinkDeep);
    doc.text('GGD', W / 2, 16, { align: 'center' });
    doc.setFontSize(5.5); doc.setFont('helvetica', 'normal');
    doc.text('KHU TU TRI', W / 2, 20, { align: 'center' });
    doc.setFontSize(5); doc.text('8/3', W / 2, 24, { align: 'center' });

    // Tiêu đề
    doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(...pinkDeep);
    doc.text('PHIEU XAC NHAN CHUYEN KHOAN', W / 2, 46, { align: 'center' });
    doc.setFontSize(7); doc.setFont('helvetica', 'normal'); doc.setTextColor(...muted);
    doc.text('Chuc Mung Ngay Quoc Te Phu Nu 8/3', W / 2, 52, { align: 'center' });

    // Mã giao dịch
    const refNo = `GGD-${(r.code || 'XXX').toUpperCase()}-${Date.now().toString().slice(-4)}`;
    doc.setDrawColor(...pink); doc.setLineWidth(0.4);
    doc.roundedRect(W / 2 - 32, 56, 64, 7, 3, 3, 'S');
    doc.setFontSize(6.5); doc.setFont('helvetica', 'bold'); doc.setTextColor(...pinkDeep);
    doc.text(`Ma GD: ${refNo}`, W / 2, 60.5, { align: 'center' });

    // ── Bảng thông tin ──
    const fields = [
        { label: 'Ten nguoi nhan:', value: r.recipientName || '—' },
        { label: 'Ma code:', value: (r.code || '—').toUpperCase() },
        { label: 'Ngan hang:', value: (r.bank || '—').toUpperCase() },
        { label: 'So tai khoan:', value: r.account || '—' },
        {
            label: 'Loi chuc:',
            value: 'Chuc ban luon xinh dep va hanh phuc.'
        },
        { label: 'Thoi gian boc loc:', value: formatTimeFull(r.drawTime) },
        { label: 'Thoi gian xu ly:', value: formatTimeFull(r.processedAt || r.createdAt) },
        { label: 'Trang thai:', value: 'Hoan thanh - Da chuyen khoan' },
    ];

    let rowY = 76;
    fields.forEach(f => {
        doc.setDrawColor(240, 220, 220); doc.setLineWidth(0.25);
        doc.line(14, rowY + 2.5, W - 14, rowY + 2.5);
        doc.setFontSize(7.5); doc.setFont('helvetica', 'normal'); doc.setTextColor(...muted);
        doc.text(f.label, 17, rowY);
        doc.setFontSize(8); doc.setFont('helvetica', 'bold'); doc.setTextColor(...dark);
        doc.text(String(f.value), W - 17, rowY, { align: 'right', maxWidth: 72 });
        rowY += 11;
    });

    // ── Khối số tiền ──
    const amountY = rowY + 6;
    doc.setFillColor(255, 248, 248);
    doc.roundedRect(14, amountY - 7, W - 28, 18, 3, 3, 'F');
    doc.setDrawColor(...pink); doc.setLineWidth(0.5);
    doc.roundedRect(14, amountY - 7, W - 28, 18, 3, 3, 'S');
    doc.setFontSize(8); doc.setFont('helvetica', 'bold'); doc.setTextColor(...pinkDeep);
    doc.text('TONG SO TIEN CHUYEN:', 20, amountY + 3);
    doc.setFontSize(14); doc.setFont('helvetica', 'bold'); doc.setTextColor(...green);
    doc.text(`${amount.toLocaleString('vi-VN')} VND`, W - 20, amountY + 4, { align: 'right' });

    // ── Dấu mộc ──
    doc.setDrawColor(...pink); doc.setLineWidth(0.7);
    doc.circle(W - 26, H - 32, 13, 'S');
    doc.setFontSize(6); doc.setFont('helvetica', 'bold'); doc.setTextColor(...pinkDeep);
    doc.text('DA DUYET', W - 26, H - 35, { align: 'center' });
    doc.text('ADMIN GGD', W - 26, H - 30, { align: 'center' });
    doc.text('8/3/2026', W - 26, H - 25, { align: 'center' });

    // ── Chữ ký ──
    const signY = H - 26; // kéo lên cao hơn để tránh footer

    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...muted);

    doc.text('Nguoi lap phieu:', 18, signY);

    doc.setFont('helvetica', 'bold');
    doc.text('Vinh', 18, signY + 3);

    doc.setDrawColor(...muted);
    doc.setLineWidth(0.3);
    doc.line(18, signY + 7, 60, signY + 7);

    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.text('(Ky, ghi ro ho ten)', 18, signY + 10);

    doc.setFont('helvetica', 'bold');
    doc.text('Tran Anh Vinh', 18, signY + 13);

    // ── Footer ──
    doc.setFillColor(...pink);
    doc.rect(0, H - 12, W, 12, 'F');
    doc.setFontSize(6); doc.setFont('helvetica', 'normal'); doc.setTextColor(...white);
    doc.text('He thong Khu Tu Tri GGD · Chuc ban 8/3 hanh phuc!', W / 2, H - 5, { align: 'center' });

    doc.save(`Phieu-${(r.code || 'GGD').toUpperCase()}-${Date.now().toString().slice(-4)}.pdf`);
}


/* ============================================================
   PAGINATION
============================================================ */
function renderPagination(totalPages) {
    const pg = document.getElementById('pagination');
    if (totalPages <= 1) { pg.innerHTML = ''; return; }
    let html = `<button class="page-btn" onclick="goPage(${historyPage - 1})" ${historyPage === 1 ? 'disabled' : ''}>‹</button>`;
    for (let p = 1; p <= totalPages; p++) {
        if (p === 1 || p === totalPages || (p >= historyPage - 2 && p <= historyPage + 2)) {
            html += `<button class="page-btn ${p === historyPage ? 'active' : ''}" onclick="goPage(${p})">${p}</button>`;
        } else if (p === historyPage - 3 || p === historyPage + 3) {
            html += `<button class="page-btn" disabled style="border:none;opacity:.4">…</button>`;
        }
    }
    html += `<button class="page-btn" onclick="goPage(${historyPage + 1})" ${historyPage === totalPages ? 'disabled' : ''}>›</button>`;
    pg.innerHTML = html;
}

function goPage(p) {
    historyPage = p;
    renderHistoryTable();
    document.querySelector('.history-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
}


/* ============================================================
   HISTORY — realtime listener
============================================================ */
db.collection("withdrawals").where("status", "==", "completed")
    .orderBy("processedAt", "desc")
    .onSnapshot(snap => {
        snap.docs.forEach(doc => { historyRawData[doc.id] = { id: doc.id, ...doc.data() }; });
        historyAllRows = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        applyHistorySearch();
    }, () => {
        db.collection("withdrawals").where("status", "==", "completed").onSnapshot(snap2 => {
            snap2.docs.forEach(doc => { historyRawData[doc.id] = { id: doc.id, ...doc.data() }; });
            historyAllRows = snap2.docs
                .map(doc => ({ id: doc.id, ...doc.data() }))
                .sort((a, b) => (b.processedAt?.seconds || 0) - (a.processedAt?.seconds || 0));
            applyHistorySearch();
        });
    });


/* ============================================================
   HISTORY — search
============================================================ */
function applyHistorySearch() {
    const q = (document.getElementById('historySearch')?.value || '').trim().toLowerCase();
    historyFiltered = !q ? [...historyAllRows] : historyAllRows.filter(r => {
        const code = codesCache[r.code] || {};
        return (r.code || '').toLowerCase().includes(q) ||
            (r.bank || '').toLowerCase().includes(q) ||
            (r.account || '').toLowerCase().includes(q) ||
            String(r.amount || '').includes(q) ||
            (code.name || '').toLowerCase().includes(q);
    });
    historyPage = 1;
    renderHistoryTable();
}

document.getElementById('historySearch').addEventListener('input', applyHistorySearch);


/* ============================================================
   EXPORT CSV — ĐẦY ĐỦ THÔNG TIN
============================================================ */
function exportCSV() {
    if (!historyAllRows.length) {
        Swal.fire({ position: 'center', title: 'Không có dữ liệu', text: 'Chưa có giao dịch nào để xuất.', icon: 'info', background: '#2a0a14', color: '#fdeaea', confirmButtonColor: '#d4a84b' });
        return;
    }

    const header = ['STT', 'Mã Code', 'Tên người nhận', 'Ngân hàng', 'Số tài khoản', 'Số tiền (VNĐ)', 'Lời chúc', 'Thời gian bốc lộc', 'Thời gian xử lý', 'Trạng thái'];
    const rows = historyAllRows.map((r, i) => {
        const code = codesCache[r.code] || {};
        return [i + 1, r.code || '', code.name || '—', (r.bank || '').toUpperCase(), r.account || '', r.amount || 0, code.message || '—', formatTimeFull(code.time), formatTimeFull(r.processedAt || r.createdAt), 'Hoàn thành'];
    });
    const totalAmount = historyAllRows.reduce((s, r) => s + Number(r.amount || 0), 0);
    const summaryRow = ['', '', '', '', 'TỔNG CỘNG', totalAmount, '', '', '', ''];
    const allRows = [header, ...rows, [], summaryRow];
    const csv = allRows.map(row => row.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `GiaoDich-8M3-${new Date().toLocaleDateString('vi-VN').replace(/\//g, '-')}.csv` });
    a.click();
    URL.revokeObjectURL(a.href);

    Swal.fire({
        position: 'center', title: 'Xuất CSV thành công! 🌸',
        html: `<p style="color:rgba(253,234,234,.75);font-size:14px;">Đã xuất <b style="color:#d4a84b;">${historyAllRows.length} giao dịch</b> với đầy đủ thông tin.</p>`,
        icon: 'success', timer: 2000, showConfirmButton: false, background: '#2a0a14', color: '#fdeaea'
    });
}


/* ============================================================
   EXPORT PDF TỔNG HỢP — TẤT CẢ GIAO DỊCH
============================================================ */
async function exportAllPDF() {
    if (!historyAllRows.length) {
        Swal.fire({ position: 'center', title: 'Không có dữ liệu', text: 'Chưa có giao dịch nào để xuất PDF.', icon: 'info', background: '#2a0a14', color: '#fdeaea', confirmButtonColor: '#d4a84b' });
        return;
    }

    Swal.fire({
        position: 'center', title: 'Đang tạo PDF...',
        html: `<p style="color:rgba(253,234,234,.65);font-size:13px;">Đang tổng hợp <b>${historyAllRows.length}</b> giao dịch 🌸</p>`,
        allowOutsideClick: false, showConfirmButton: false,
        background: '#2a0a14', color: '#fdeaea',
        didOpen: () => Swal.showLoading(),
    });

    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
        const W = doc.internal.pageSize.getWidth();
        const H = doc.internal.pageSize.getHeight();

        const pink = [255, 183, 178];
        const pinkDeep = [180, 80, 90];
        const gold = [180, 140, 60];
        const dark = [60, 30, 30];
        const muted = [130, 100, 100];
        const green = [30, 140, 100];
        const white = [255, 255, 255];
        const totalAmount = historyAllRows.reduce((s, r) => s + Number(r.amount || 0), 0);

        historyAllRows.forEach((rawRow, idx) => {
            const r = mergeCodeData(rawRow);
            const amount = Number(r.amount || 0);
            if (idx > 0) doc.addPage();

            doc.setFillColor(...white); doc.rect(0, 0, W, H, 'F');
            doc.setFillColor(...pink); doc.rect(0, 0, W, 38, 'F');

            doc.setFillColor(...white); doc.circle(W / 2, 18, 12, 'F');
            doc.setFontSize(7); doc.setFont('helvetica', 'bold'); doc.setTextColor(...pinkDeep);
            doc.text('GGD', W / 2, 16, { align: 'center' });
            doc.setFontSize(5.5); doc.setFont('helvetica', 'normal');
            doc.text('KHU TU TRI', W / 2, 20, { align: 'center' });
            doc.setFontSize(5); doc.text('8/3', W / 2, 24, { align: 'center' });

            doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(...pinkDeep);
            doc.text('PHIEU XAC NHAN CHUYEN KHOAN', W / 2, 46, { align: 'center' });
            doc.setFontSize(7); doc.setFont('helvetica', 'normal'); doc.setTextColor(...muted);
            doc.text('Chuc Mung Ngay Quoc Te Phu Nu 8/3', W / 2, 52, { align: 'center' });

            doc.setFontSize(7); doc.setFont('helvetica', 'bold'); doc.setTextColor(...gold);
            doc.text(`Phieu so: ${String(idx + 1).padStart(3, '0')} / ${historyAllRows.length}`, W / 2, 58, { align: 'center' });

            const refNo = `GGD-${(r.code || 'XXX').toUpperCase()}-${String(idx + 1).padStart(3, '0')}`;
            doc.setDrawColor(...pink); doc.setLineWidth(0.4);
            doc.roundedRect(W / 2 - 32, 61, 64, 7, 3, 3, 'S');
            doc.setFontSize(6.5); doc.setFont('helvetica', 'bold'); doc.setTextColor(...pinkDeep);
            doc.text(`Ma GD: ${refNo}`, W / 2, 65.5, { align: 'center' });

            const fields = [
                { label: 'Ten nguoi nhan:', value: r.recipientName || '—' },
                { label: 'Ma code:', value: (r.code || '—').toUpperCase() },
                { label: 'Ngan hang:', value: (r.bank || '—').toUpperCase() },
                { label: 'So tai khoan:', value: r.account || '—' },
                {
                    label: 'Loi chuc:',
                    value: 'Chuc ban luon xinh dep va hanh phuc.'
                },

                { label: 'Thoi gian boc loc:', value: formatTimeFull(r.drawTime) },
                { label: 'Thoi gian xu ly:', value: formatTimeFull(r.processedAt || r.createdAt) },
                { label: 'Trang thai:', value: 'Hoan thanh - Da chuyen khoan' },
            ];

            let rowY = 78;
            fields.forEach(f => {
                doc.setDrawColor(240, 220, 220); doc.setLineWidth(0.25);
                doc.line(14, rowY + 2.5, W - 14, rowY + 2.5);
                doc.setFontSize(7.5); doc.setFont('helvetica', 'normal'); doc.setTextColor(...muted);
                doc.text(f.label, 17, rowY);
                doc.setFontSize(8); doc.setFont('helvetica', 'bold'); doc.setTextColor(...dark);
                doc.text(String(f.value), W - 17, rowY, { align: 'right', maxWidth: 70 });
                rowY += 11;
            });

            const amountY = rowY + 6;
            doc.setFillColor(255, 248, 248);
            doc.roundedRect(14, amountY - 7, W - 28, 18, 3, 3, 'F');
            doc.setDrawColor(...pink); doc.setLineWidth(0.5);
            doc.roundedRect(14, amountY - 7, W - 28, 18, 3, 3, 'S');
            doc.setFontSize(8); doc.setFont('helvetica', 'bold'); doc.setTextColor(...pinkDeep);
            doc.text('TONG SO TIEN CHUYEN:', 20, amountY + 3);
            doc.setFontSize(14); doc.setFont('helvetica', 'bold'); doc.setTextColor(...green);
            doc.text(`${amount.toLocaleString('vi-VN')} VND`, W - 20, amountY + 4, { align: 'right' });

            doc.setDrawColor(...pink); doc.setLineWidth(0.7);
            doc.circle(W - 26, H - 32, 13, 'S');
            doc.setFontSize(6); doc.setFont('helvetica', 'bold'); doc.setTextColor(...pinkDeep);
            doc.text('DA DUYET', W - 26, H - 35, { align: 'center' });
            doc.text('ADMIN GGD', W - 26, H - 30, { align: 'center' });
            doc.text('8/3/2026', W - 26, H - 25, { align: 'center' });

            doc.setFillColor(...pink); doc.rect(0, H - 12, W, 12, 'F');
            doc.setFontSize(6); doc.setFont('helvetica', 'normal'); doc.setTextColor(...white);
            doc.text('He thong Khu Tu Tri GGD · Chuc ban 8/3 hanh phuc!', W / 2, H - 5, { align: 'center' });

            // ── Chữ ký ──
            const signY = H - 26; // kéo lên cao hơn để tránh footer

            doc.setFontSize(7);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(...muted);

            doc.text('Nguoi lap phieu:', 18, signY);

            doc.setFont('helvetica', 'bold');
            doc.text('Vinh', 18, signY + 3);

            doc.setDrawColor(...muted);
            doc.setLineWidth(0.3);
            doc.line(18, signY + 7, 60, signY + 7);

            doc.setFontSize(6.5);
            doc.setFont('helvetica', 'normal');
            doc.text('(Ky, ghi ro ho ten)', 18, signY + 10);

            doc.setFont('helvetica', 'bold');
            doc.text('Tran Anh Vinh', 18, signY + 13);


        });

        // ── Trang tổng kết ──
        doc.addPage();
        doc.setFillColor(...white); doc.rect(0, 0, W, H, 'F');
        doc.setFillColor(...pink); doc.rect(0, 0, W, 38, 'F');
        doc.setFontSize(13); doc.setFont('helvetica', 'bold'); doc.setTextColor(...pinkDeep);
        doc.text('TONG KET GIAO DICH', W / 2, 24, { align: 'center' });
        doc.setFontSize(7); doc.setFont('helvetica', 'normal'); doc.setTextColor(...white);
        doc.text('Bao cao tong hop - Khu Tu Tri GGD 8/3/2026', W / 2, 32, { align: 'center' });

        const summaryFields = [
            { label: 'Tong so giao dich hoan thanh:', value: `${historyAllRows.length} phieu` },
            { label: 'Tong so tien da chuyen:', value: `${totalAmount.toLocaleString('vi-VN')} VND` },
            { label: 'Ngay xuat bao cao:', value: new Date().toLocaleDateString('vi-VN') },
            { label: 'Nguoi lap bao cao:', value: 'Admin GGD' },
        ];
        let sy = 60;
        summaryFields.forEach(f => {
            doc.setDrawColor(240, 220, 220); doc.setLineWidth(0.25);
            doc.line(14, sy + 2.5, W - 14, sy + 2.5);
            doc.setFontSize(8); doc.setFont('helvetica', 'normal'); doc.setTextColor(...muted);
            doc.text(f.label, 17, sy);
            doc.setFontSize(9); doc.setFont('helvetica', 'bold'); doc.setTextColor(...dark);
            doc.text(f.value, W - 17, sy, { align: 'right' });
            sy += 13;
        });

        const totY = sy + 10;
        doc.setFillColor(255, 245, 245);
        doc.roundedRect(14, totY - 9, W - 28, 22, 4, 4, 'F');
        doc.setDrawColor(...pink); doc.setLineWidth(0.6);
        doc.roundedRect(14, totY - 9, W - 28, 22, 4, 4, 'S');
        doc.setFontSize(9); doc.setFont('helvetica', 'bold'); doc.setTextColor(...pinkDeep);
        doc.text('TONG TIEN:', 20, totY + 4);
        doc.setFontSize(16); doc.setFont('helvetica', 'bold'); doc.setTextColor(...green);
        doc.text(`${totalAmount.toLocaleString('vi-VN')} VND`, W - 20, totY + 5, { align: 'right' });

        doc.setFillColor(...pink); doc.rect(0, H - 12, W, 12, 'F');
        doc.setFontSize(6); doc.setFont('helvetica', 'normal'); doc.setTextColor(...white);
        doc.text('He thong Khu Tu Tri GGD · Chuc ban 8/3 hanh phuc!', W / 2, H - 5, { align: 'center' });

        doc.save(`BaoCao-GiaoDich-8M3-${new Date().toLocaleDateString('vi-VN').replace(/\//g, '-')}.pdf`);

        Swal.fire({
            position: 'center', title: 'Xuất PDF thành công! 🌸',
            html: `<p style="color:rgba(253,234,234,.75);font-size:14px;">Đã tạo file PDF tổng hợp <b style="color:#d4a84b;">${historyAllRows.length} giao dịch</b> + 1 trang tổng kết.</p>`,
            icon: 'success', timer: 2500, timerProgressBar: true, showConfirmButton: false, background: '#2a0a14', color: '#fdeaea'
        });
    } catch (err) {
        Swal.fire({ position: 'center', title: 'Lỗi tạo PDF!', text: err.message, icon: 'error', background: '#2a0a14', color: '#fdeaea' });
    }
}


/* ============================================================
   XÓA TOÀN BỘ LỊCH SỬ GIAO DỊCH
============================================================ */
async function confirmClearHistory() {
    if (!historyAllRows.length) {
        Swal.fire({ position: 'center', title: 'Không có gì để xóa', text: 'Lịch sử giao dịch đang trống rồi!', icon: 'info', background: '#2a0a14', color: '#fdeaea', confirmButtonColor: '#d4a84b' });
        return;
    }

    const step1 = await Swal.fire({
        position: 'center',
        title: '<span style="color:#e8194a;font-family:\'Cormorant Garamond\',serif;font-size:1.8rem;">🗑 Xóa Lịch Sử?</span>',
        html: `<div style="text-align:center;line-height:1.9;font-size:14px;color:rgba(253,234,234,.75);">
                Sắp xóa vĩnh viễn <b style="color:#ff6691;">${historyAllRows.length} giao dịch</b> khỏi hệ thống.<br><br>
                <span style="font-size:13px;color:#e8a020;">⚠️ Hành động này <u>không thể hoàn tác</u>!</span><br>
                <span style="font-size:12px;color:rgba(253,234,234,.40);">Hãy xuất CSV hoặc PDF trước nếu cần lưu trữ.</span>
               </div>`,
        showCancelButton: true, confirmButtonText: 'Tiếp tục →', cancelButtonText: 'Hủy',
        confirmButtonColor: '#e8194a', cancelButtonColor: 'rgba(255,255,255,.1)',
        background: '#2a0a14', color: '#fdeaea', backdrop: 'rgba(0,0,0,0.75)',
    });
    if (!step1.isConfirmed) return;

    const step2 = await Swal.fire({
        position: 'center', title: 'Nhập mã xác nhận',
        html: `<p style="color:rgba(253,234,234,.65);font-size:13px;margin-bottom:8px;">Gõ <b style="color:#ff6691;">XOA</b> để xác nhận xóa toàn bộ lịch sử</p>`,
        input: 'text', inputPlaceholder: 'Nhập XOA...',
        inputAttributes: { autocomplete: 'off', style: 'text-align:center;font-weight:700;letter-spacing:4px;font-size:18px;' },
        showCancelButton: true, confirmButtonText: '🗑 Xóa ngay', cancelButtonText: 'Hủy',
        confirmButtonColor: '#e8194a', cancelButtonColor: 'rgba(255,255,255,.1)',
        background: '#2a0a14', color: '#fdeaea',
        preConfirm: (val) => {
            if ((val || '').trim().toUpperCase() !== 'XOA') Swal.showValidationMessage('Nhập đúng "XOA" để tiếp tục!');
            return val;
        }
    });
    if (!step2.isConfirmed) return;

    Swal.fire({ position: 'center', title: 'Đang xóa...', html: '<p style="color:rgba(253,234,234,.65);font-size:13px;">Vui lòng chờ 🌸</p>', allowOutsideClick: false, showConfirmButton: false, background: '#2a0a14', color: '#fdeaea', didOpen: () => Swal.showLoading() });

    try {
        const snap = await db.collection("withdrawals").get();
        const BATCH_SIZE = 400;
        let batch = db.batch();
        let count = 0;
        for (const doc of snap.docs) {
            batch.delete(doc.ref);
            count++;
            if (count % BATCH_SIZE === 0) { await batch.commit(); batch = db.batch(); }
        }
        if (count % BATCH_SIZE !== 0) await batch.commit();
        updateStats();
        Swal.fire({ position: 'center', title: 'Đã xóa sạch! 🗑', html: `<p style="color:rgba(253,234,234,.75);font-size:14px;">Đã xóa <b style="color:#ff6691;">${snap.size} giao dịch</b> khỏi hệ thống.</p>`, icon: 'success', iconColor: '#e8194a', timer: 2500, timerProgressBar: true, showConfirmButton: false, background: '#2a0a14', color: '#fdeaea' });
    } catch (err) {
        Swal.fire({ position: 'center', title: 'Lỗi!', text: err.message, icon: 'error', background: '#2a0a14', color: '#fdeaea' });
    }
}
const logoScreen = document.getElementById("logoScreen");
const video = document.getElementById("video");
const enterScreen = document.getElementById("enterScreen");
const enterBtn = document.querySelector(".enter-btn");

let started = false;
let fireworkInterval; // Biến để quản lý chu kỳ bắn pháo hoa

function startVideo() {
    if (started) return;
    started = true;

    // --- DỪNG PHÁO HOA TẠI ĐÂY ---
    stopFireworks();

    video.muted = false;
    logoScreen.style.opacity = "0";

    setTimeout(() => {
        logoScreen.style.display = "none";
    }, 600);

    video.play().catch(err => {
        console.log("Video error:", err);
    });
}

/* HÀM DỪNG VÀ XÓA PHÁO HOA */
function stopFireworks() {
    // 1. Ngừng tạo pháo hoa mới
    if (fireworkInterval) {
        clearInterval(fireworkInterval);
    }

    // 2. Làm mờ và xóa container chứa các hạt đang bay
    const container = document.querySelector('.firework-container');
    if (container) {
        container.style.transition = "opacity 0.5s ease";
        container.style.opacity = "0";
        setTimeout(() => container.remove(), 500);
    }
}

/* CLICK / TOUCH */
logoScreen.addEventListener("pointerdown", startVideo);

/* VIDEO KẾT THÚC */
video.addEventListener("ended", () => {
    enterScreen.style.opacity = "1";
    enterScreen.style.pointerEvents = "auto";
    setTimeout(() => {
        window.location.href = "Home/index.html";
    }, 5000);
});

/* BẤM NÚT */
if (enterBtn) {
    enterBtn.addEventListener("click", (e) => {
        e.preventDefault();
        window.location.href = "Home/index.html";
    });
}

/* TẠO PHÁO HOA */
function createFireworks() {
    const container = document.createElement('div');
    container.className = 'firework-container';
    // Đảm bảo container này không chặn click của bạn
    container.style.pointerEvents = "none";
    document.body.appendChild(container);

    for (let i = 0; i < 3; i++) {
        setTimeout(() => addFirework(container), i * 500);
    }

    // Gán interval vào biến đã khai báo ở trên
    fireworkInterval = setInterval(() => {
        addFirework(container);
    }, 2000);
}

function addFirework(container) {
    if (!container || !document.body.contains(container)) return;

    const particleCount = 12;
    const xPos = Math.random() * 100 + 'vw';
    const colors = ['#2db190', '#ffb7c5', '#fff9c4', '#ffffff'];
    const color = colors[Math.floor(Math.random() * colors.length)];

    for (let i = 0; i < particleCount; i++) {
        const particle = document.createElement('div');
        particle.className = 'firework-particle';
        particle.style.left = xPos;
        particle.style.backgroundColor = color;
        particle.style.boxShadow = `0 0 10px ${color}, 0 0 20px ${color}`;
        particle.style.animationDelay = (Math.random() * 0.2) + 's';

        const xDir = (Math.random() - 0.5) * 100;
        particle.style.setProperty('--x-dir', `${xDir}px`);

        container.appendChild(particle);
        setTimeout(() => { if (particle) particle.remove(); }, 3000);
    }
}

createFireworks();

function startVideo() {
    if (started) return;
    started = true;

    // 1. Dừng pháo hoa ngay lập tức
    stopFireworks();

    // 2. Ẩn dòng thông báo âm thanh
    const notice = document.querySelector('.audio-notice');
    if (notice) {
        notice.style.transition = "opacity 0.5s ease";
        notice.style.opacity = "0";
        setTimeout(() => notice.remove(), 500);
    }

    // 3. Mở âm thanh và chạy video
    video.muted = false;
    logoScreen.style.opacity = "0";

    setTimeout(() => {
        logoScreen.style.display = "none";
    }, 600);

    video.play().catch(err => {
        console.log("Video error:", err);
    });
}
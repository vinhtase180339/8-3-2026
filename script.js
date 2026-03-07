const logoScreen = document.getElementById("logoScreen");
const video = document.getElementById("video");
const enterScreen = document.getElementById("enterScreen");
const enterBtn = document.querySelector(".enter-btn");

let started = false;
let fireworkInterval;

// Fix Android: preload video ngay khi trang load
video.load();

/* HÀM DỪNG VÀ XÓA PHÁO HOA */
function stopFireworks() {
    if (fireworkInterval) clearInterval(fireworkInterval);
    const container = document.querySelector('.firework-container');
    if (container) {
        container.style.transition = "opacity 0.5s ease";
        container.style.opacity = "0";
        setTimeout(() => container.remove(), 500);
    }
}

/* CLICK / TOUCH - dùng cả 2 event để chắc chắn bắt được trên Android */
logoScreen.addEventListener("pointerdown", startVideo);
logoScreen.addEventListener("touchstart", startVideo, { passive: true });

/* VIDEO KẾT THÚC */
video.addEventListener("ended", () => {
    enterScreen.style.opacity = "1";
    enterScreen.style.pointerEvents = "auto";
    setTimeout(() => {
        window.location.href = "Home/index.html";
    }, 5000);
});

// Fallback: nếu video không load được sau 8s thì nhảy trang
const fallback = setTimeout(() => {
    window.location.href = "Home/index.html";
}, 8000);

video.addEventListener("ended", () => clearTimeout(fallback));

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
    container.style.pointerEvents = "none";
    document.body.appendChild(container);
    for (let i = 0; i < 3; i++) {
        setTimeout(() => addFirework(container), i * 500);
    }
    fireworkInterval = setInterval(() => addFirework(container), 2000);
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

/* START VIDEO */
function startVideo() {
    if (started) return;
    started = true;

    clearTimeout(fallback); // hủy fallback nếu user đã bấm

    stopFireworks();

    const notice = document.querySelector('.audio-notice');
    if (notice) {
        notice.style.transition = "opacity 0.5s ease";
        notice.style.opacity = "0";
        setTimeout(() => notice.remove(), 500);
    }

    // Android: phải muted khi play, sau đó mới unmute
    video.muted = true;
    video.play().then(() => {
        video.muted = false; // unmute sau khi play thành công
    }).catch(err => {
        console.log("Video error:", err);
        // Nếu play thất bại, nhảy trang luôn
        window.location.href = "Home/index.html";
    });

    logoScreen.style.opacity = "0";
    setTimeout(() => { logoScreen.style.display = "none"; }, 600);
}
const logoScreen = document.getElementById("logoScreen");
const video = document.getElementById("video");
const enterScreen = document.getElementById("enterScreen");
const enterBtn = document.querySelector(".enter-btn");

let started = false;
let fireworkInterval;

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

/* START VIDEO - chỉ giữ 1 hàm duy nhất */
function startVideo() {
    if (started) return;
    started = true;

    stopFireworks();

    const notice = document.querySelector('.audio-notice');
    if (notice) {
        notice.style.transition = "opacity 0.5s ease";
        notice.style.opacity = "0";
        setTimeout(() => notice.remove(), 500);
    }

    video.muted = false;
    logoScreen.style.opacity = "0";
    setTimeout(() => { logoScreen.style.display = "none"; }, 600);
    video.play().catch(err => console.log("Video error:", err));
}
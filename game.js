// --- 1. 기본 설정 및 변수 선언 ---

let scene, camera, renderer, controls;
let clock = new THREE.Clock();

// 플레이어 움직임 관련 변수
let moveForward = false;
let moveBackward = false;
let moveLeft = false;
let moveRight = false;
let canJump = false; // 점프 가능 여부
let velocity = new THREE.Vector3();
let direction = new THREE.Vector3();
let raycaster; // 충돌 감지용 Raycaster
let gravity = 9.8 * 100; // 중력 (단위 조절)

// 골 지점 관련 변수
let goalBox, goalReached = false;

// 게임 상태 관리
let gameStarted = false;
let startTime = 0;
let bestTime = localStorage.getItem('bestTime') || null;
let isDead = false;
let respawnPosition = new THREE.Vector3(0, 20, -50); // 리스폰 위치 (첫 번째 발판 위)
let deathHeight = -20; // 이 높이 아래로 떨어지면 죽음 (바닥과 발판 간격 증가)

// UI 요소들
let blocker, instructions, gameUI, crosshair, positionDisplay, velocityDisplay, distanceDisplay;

// --- 2. 초기화 함수 ---

function init() {
    // 씬 설정
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb); // 하늘색 배경
    scene.fog = new THREE.Fog(0x87ceeb, 0, 750); // 안개 효과

    // 카메라 설정 (1인칭 시점)
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 1, 1000);
    camera.position.set(0, 25, -50); // 카메라를 첫 번째 발판 위로 설정

    // 렌더러 설정
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.appendChild(renderer.domElement);

    // 포인터 잠금 컨트롤 (1인칭 시점의 핵심)
    controls = new THREE.PointerLockControls(camera, document.body);

    // DOM 요소 가져오기
    blocker = document.getElementById('blocker');
    instructions = document.getElementById('instructions');
    gameUI = document.getElementById('gameUI');
    crosshair = document.getElementById('crosshair');
    positionDisplay = document.getElementById('position');
    velocityDisplay = document.getElementById('velocity');
    distanceDisplay = document.getElementById('distance');

    instructions.addEventListener('click', function () {
        controls.lock(); // 마우스 클릭 시 시점 잠금
    });

    controls.addEventListener('lock', function () {
        blocker.style.display = 'none';
        gameUI.classList.remove('hidden');
        crosshair.classList.remove('hidden');
        gameStarted = true;
        startTime = Date.now();
    });

    controls.addEventListener('unlock', function () {
        blocker.style.display = 'flex';
        gameUI.classList.add('hidden');
        crosshair.classList.add('hidden');
    });

    // 충돌 감지를 위한 Raycaster
    raycaster = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 10);

    // 빛 설정 (향상된 조명)
    const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
    scene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(50, 50, 50);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    directionalLight.shadow.camera.near = 0.5;
    directionalLight.shadow.camera.far = 500;
    directionalLight.shadow.camera.left = -100;
    directionalLight.shadow.camera.right = 100;
    directionalLight.shadow.camera.top = 100;
    directionalLight.shadow.camera.bottom = -100;
    scene.add(directionalLight);
    
    // 맵 생성
    createMap();

    // 이벤트 리스너 등록
    document.addEventListener('keydown', onKeyDown, false);
    document.addEventListener('keyup', onKeyUp, false);
    window.addEventListener('resize', onWindowResize, false);
    
    // 마우스 클릭 이벤트 (골 지점 클릭 감지)
    document.addEventListener('click', onMouseClick, false);

    // 게임 루프 시작
    animate();
}

// --- 3. 맵 생성 (플랫폼 및 골 지점) ---

function createMap() {
    // 바닥 (Ground) - 그림자 지원
    const floorGeometry = new THREE.PlaneGeometry(2000, 2000, 100, 100);
    floorGeometry.rotateX(- Math.PI / 2);
    const floorMaterial = new THREE.MeshLambertMaterial({ color: 0xcccccc });
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.receiveShadow = true;
    scene.add(floor);

    // 시작지점 아래 킬파트 (빨간색)
    const killPlatformGeometry = new THREE.BoxGeometry(100, 5, 100);
    const killPlatformMaterial = new THREE.MeshLambertMaterial({ color: 0xff0000 }); // 빨간색
    const killPlatform = new THREE.Mesh(killPlatformGeometry, killPlatformMaterial);
    killPlatform.position.set(0, 2.5, -50); // 시작지점 아래
    killPlatform.castShadow = true;
    killPlatform.receiveShadow = true;
    scene.add(killPlatform);

    // 플랫폼들 (그림자 지원) - 일정한 크기와 간격으로 점프 가능하게 설정
    const platform1 = createPlatform(60, 8, 60, 0x00ff00, 0, 15, -50);
    scene.add(platform1);
    
    const platform2 = createPlatform(60, 8, 60, 0x00ffff, 80, 20, -120);
    scene.add(platform2);

    const platform3 = createPlatform(60, 8, 60, 0xff00ff, 160, 25, -190);
    scene.add(platform3);

    // 연장된 코스 - 일정한 간격과 크기
    const platform4 = createPlatform(60, 8, 60, 0xff6600, 240, 30, -260);
    scene.add(platform4);
    
    const platform5 = createPlatform(60, 8, 60, 0x6600ff, 320, 35, -330);
    scene.add(platform5);
    
    const platform6 = createPlatform(60, 8, 60, 0xffff00, 400, 40, -400);
    scene.add(platform6);
    
    const platform7 = createPlatform(60, 8, 60, 0xff00ff, 480, 45, -470);
    scene.add(platform7);
    
    const platform8 = createPlatform(60, 8, 60, 0x00ff00, 560, 50, -540);
    scene.add(platform8);
    
    const platform9 = createPlatform(60, 8, 60, 0x00ffff, 640, 55, -610);
    scene.add(platform9);
    
    const platform10 = createPlatform(60, 8, 60, 0xff00ff, 720, 60, -680);
    scene.add(platform10);
    
    const platform11 = createPlatform(60, 8, 60, 0xff6600, 800, 65, -750);
    scene.add(platform11);
    
    const platform12 = createPlatform(60, 8, 60, 0x6600ff, 880, 70, -820);
    scene.add(platform12);


    // 골 지점 (Goal) - 클릭 가능한 끝지점
    const goalGeometry = new THREE.BoxGeometry(20, 20, 20);
    const goalMaterial = new THREE.MeshLambertMaterial({ 
        color: 0xffa500, 
        transparent: true, 
        opacity: 0.9 
    });
    goalBox = new THREE.Mesh(goalGeometry, goalMaterial);
    goalBox.position.set(880, 80, -890); // 오른쪽 경로 끝
    goalBox.castShadow = true;
    goalBox.userData = { clickable: true }; // 클릭 가능 표시
    scene.add(goalBox);

    // 골 지점 주변 장식
    const goalRingGeometry = new THREE.TorusGeometry(25, 4, 8, 16);
    const goalRingMaterial = new THREE.MeshLambertMaterial({ color: 0xffa500 });
    const goalRing = new THREE.Mesh(goalRingGeometry, goalRingMaterial);
    goalRing.position.copy(goalBox.position);
    goalRing.rotation.x = Math.PI / 2;
    goalRing.castShadow = true;
    scene.add(goalRing);

}

// 플랫폼 생성 도우미 함수 (그림자 지원)
function createPlatform(width, height, depth, color, x, y, z) {
    const geometry = new THREE.BoxGeometry(width, height, depth);
    const material = new THREE.MeshLambertMaterial({ color: color });
    const platform = new THREE.Mesh(geometry, material);
    platform.position.set(x, y, z);
    platform.castShadow = true;
    platform.receiveShadow = true;
    return platform;
}

// --- 4. 이벤트 핸들러 ---

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function onKeyDown(event) {
    switch (event.code) {
        case 'KeyW': moveForward = true; break;
        case 'KeyA': moveLeft = true; break;
        case 'KeyS': moveBackward = true; break;
        case 'KeyD': moveRight = true; break;
        case 'Space': 
            if (canJump === true) {
                velocity.y += 350; // 점프 힘
                canJump = false;
            }
            event.preventDefault();
            break;
        case 'Escape':
            controls.unlock();
            break;
    }
}

function onKeyUp(event) {
    switch (event.code) {
        case 'KeyW': moveForward = false; break;
        case 'KeyA': moveLeft = false; break;
        case 'KeyS': moveBackward = false; break;
        case 'KeyD': moveRight = false; break;
    }
}

// 마우스 클릭 이벤트 (골 지점 클릭 감지)
function onMouseClick(event) {
    if (!goalReached) return;
    
    // 마우스 위치를 정규화된 좌표로 변환
    const mouse = new THREE.Vector2();
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    
    // 레이캐스터로 클릭된 객체 감지
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, camera);
    
    const intersects = raycaster.intersectObjects([goalBox]);
    
    if (intersects.length > 0) {
        completeGame();
    }
}

// --- 5. UI 업데이트 함수 ---

function updateUI() {
    if (!gameStarted) return;
    
    const playerPos = controls.getObject().position;
    const speed = Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z);
    const goalPos = goalBox.position;
    const distance = playerPos.distanceTo(goalPos);
    
    positionDisplay.textContent = `${Math.round(playerPos.x)}, ${Math.round(playerPos.y)}, ${Math.round(playerPos.z)}`;
    velocityDisplay.textContent = Math.round(speed);
    distanceDisplay.textContent = Math.round(distance);
}

// --- 6. 죽음 및 리스폰 시스템 ---

function playerDie() {
    if (isDead) return;
    
    isDead = true;
    alert("💀 죽었습니다! 💀");
    controls.unlock();
}


// --- 7. 게임 완료 처리 ---

function completeGame() {
    alert("끝!");
    controls.unlock();
    
    // 게임 재시작 옵션
    if (confirm('다시 플레이하시겠습니까?')) {
        location.reload();
    }
}

// --- 7. 애니메이션 루프 (게임 로직) ---

function animate() {
    requestAnimationFrame(animate);

    if (controls.isLocked === true && goalReached === false && !isDead) {
        const delta = clock.getDelta();

        // 7-1. 충돌 감지 (땅에 닿았는지 확인)
        raycaster.ray.origin.copy(controls.getObject().position);
        raycaster.ray.origin.y -= 10; // 플레이어 발 밑에서 레이 발사
        
        const intersections = raycaster.intersectObjects(scene.children, false);
        const onObject = intersections.length > 0;

        // 7-2. 중력 적용
        velocity.y -= gravity * delta; 
        
        // 7-3. 마찰력 적용 (움직임 감속)
        velocity.x -= velocity.x * 10.0 * delta;
        velocity.z -= velocity.z * 10.0 * delta;

        // 7-4. 이동 방향 계산
        direction.z = Number(moveForward) - Number(moveBackward);
        direction.x = Number(moveRight) - Number(moveLeft);
        direction.normalize(); // 대각선 이동 속도 보정

        // 이동 속도 설정
        const speed = 1000.0;
        if (moveForward || moveBackward) velocity.z -= direction.z * speed * delta;
        if (moveLeft || moveRight) velocity.x -= direction.x * speed * delta;

        // 7-5. 땅에 닿았을 때 점프 가능 설정 및 Y 속도 초기화
        if (onObject === true) {
            velocity.y = Math.max(0, velocity.y); // 땅에 닿으면 하강 멈춤
            canJump = true;
        }

        // 7-6. 카메라(플레이어) 위치 업데이트
        controls.moveRight(- velocity.x * delta);
        controls.moveForward(- velocity.z * delta);
        controls.getObject().position.y += velocity.y * delta; // 중력/점프 적용

        // 7-7. 회색 바닥에 닿으면 죽음
        if (controls.getObject().position.y < 5) {
            playerDie();
        }
        
        // 7-9. 골 지점 도달 감지 (오른쪽 경로)
        const playerPos = controls.getObject().position;
        const goalPos = goalBox.position;
        const distance = playerPos.distanceTo(goalPos);

        if (distance < 25 && goalReached === false) { 
            goalReached = true;
            // 클릭 대기 상태로 변경
            alert("골 지점에 도달했습니다! 골 지점을 클릭하세요!");
        }
        
        // UI 업데이트
        updateUI();
    }

    renderer.render(scene, camera);
}

// 게임 시작
init();


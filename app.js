/* ===== 浮屿 FLOTU · WebGL 漫游作品集（本地测试页） =====
 * Three.js r128 via CDN。所有几何与纹理均程序生成，无外部素材。
 */
(function () {
  'use strict';

  /* ---------- 占位作品数据（与 index.html 的 data-work 0-3 对应） ---------- */
  var WORKS = [
    { no: '01', title: '折叠山海', tag: '交互装置 · WebGL', desc: '占位简介：以褶皱地形为母题的交互装置原型，观者的移动会改变山脊的折叠方式。非真实项目。' },
    { no: '02', title: '回声几何', tag: '生成艺术 · GLSL', desc: '占位简介：由声音频谱驱动的几何生长实验，每一次回声都会留下一层新的多面体。非真实项目。' },
    { no: '03', title: '漂移群岛', tag: '实时渲染 · 粒子', desc: '占位简介：十万级粒子构成的漂浮群岛，随时间缓慢漂移、聚合与消散。非真实项目。' },
    { no: '04', title: '静默立方', tag: '动态视觉 · 品牌', desc: '占位简介：为虚构品牌设计的动态视觉系统，立方体在静默中呼吸、旋转、反射环境光。非真实项目。' }
  ];

  var canvas = document.getElementById('scene');
  var loader = document.getElementById('loader');
  var fallback = document.getElementById('fallback');
  var fallbackMsg = document.getElementById('fallbackMsg');
  var overlay = document.getElementById('overlay');
  var modalNo = document.getElementById('modalNo');
  var modalTitle = document.getElementById('modalTitle');
  var modalTag = document.getElementById('modalTag');
  var modalDesc = document.getElementById('modalDesc');
  var modalClose = document.querySelector('.modal-close');
  var workButtons = Array.prototype.slice.call(document.querySelectorAll('.work-item'));

  var prefersReducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function showFallback(message) {
    if (message && fallbackMsg) fallbackMsg.textContent = message;
    if (fallback) fallback.hidden = false;
    if (loader) loader.classList.add('done');
  }

  /* ---------- 弹层（DOM 侧，独立于 WebGL 是否可用） ---------- */
  var lastFocused = null;

  function openModal(index) {
    var w = WORKS[index];
    if (!w || !overlay) return;
    lastFocused = document.activeElement;
    modalNo.textContent = w.no;
    modalTitle.textContent = w.title;
    modalTag.textContent = w.tag;
    modalDesc.textContent = w.desc;
    overlay.hidden = false;
    if (modalClose) modalClose.focus();
  }

  function closeModal() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
  }

  workButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var idx = parseInt(btn.getAttribute('data-work'), 10);
      openModal(idx);
      if (typeof focusWork === 'function') focusWork(idx);
    });
  });
  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (overlay) {
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeModal();
    });
  }

  /* ---------- WebGL 可用性检测 ---------- */
  function webglSupported() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext &&
        (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) {
      return false;
    }
  }

  if (typeof THREE === 'undefined') {
    showFallback('Three.js 资源未能加载（本地测试页依赖 CDN，请确认网络可用）。你仍可通过上方「作品索引」浏览内容。');
    return;
  }
  if (!webglSupported()) {
    showFallback('你的浏览器或设备不支持 WebGL。你仍可通过上方「作品索引」浏览内容。');
    return;
  }

  /* ---------- 场景基础 ---------- */
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  } catch (e) {
    showFallback('WebGL 上下文创建失败：' + e.message + '。你仍可通过上方「作品索引」浏览内容。');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x0b0d12, 1);

  var scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0b0d12, 0.016);

  var camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 300);

  /* 灯光 */
  scene.add(new THREE.AmbientLight(0x404a5e, 0.9));
  var keyLight = new THREE.DirectionalLight(0xe8b45a, 0.7);
  keyLight.position.set(12, 18, 8);
  scene.add(keyLight);
  var accentLight = new THREE.PointLight(0x7fd1c8, 1.1, 60);
  scene.add(accentLight);

  /* ---------- 漫游路径（相机沿曲线前进） ---------- */
  var pathCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 2.5, 26),
    new THREE.Vector3(-7, 3.2, 14),
    new THREE.Vector3(6, 2.2, 4),
    new THREE.Vector3(-5, 4.0, -8),
    new THREE.Vector3(4, 2.6, -20),
    new THREE.Vector3(0, 3.4, -34)
  ]);

  /* ---------- 作品岛屿（4 组，程序生成） ---------- */
  var ACCENT = 0x7fd1c8;
  var WARM = 0xe8b45a;
  var workGroups = [];   // 每组一个 Group，含卡片与装饰几何
  var cardMeshes = [];   // 供 Raycast

  function makeCardTexture(index) {
    var cv = document.createElement('canvas');
    cv.width = 512; cv.height = 320;
    var ctx = cv.getContext('2d');
    // 卡片底
    ctx.fillStyle = '#141824';
    ctx.fillRect(0, 0, 512, 320);
    ctx.strokeStyle = 'rgba(127,209,200,0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, 500, 308);
    // 编号
    ctx.fillStyle = '#e8b45a';
    ctx.font = '600 26px "Courier New", monospace';
    ctx.fillText(WORKS[index].no, 30, 52);
    // 标题（中文）
    ctx.fillStyle = '#eef1f6';
    ctx.font = '600 44px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(WORKS[index].title, 30, 120);
    // 标签
    ctx.fillStyle = '#9aa3b2';
    ctx.font = '22px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(WORKS[index].tag, 30, 165);
    // 程序生成装饰线（每张卡片不同纹理）
    ctx.strokeStyle = 'rgba(127,209,200,0.35)';
    ctx.lineWidth = 1.5;
    var seed = index * 7 + 3;
    for (var i = 0; i < 14; i++) {
      var y = 200 + Math.sin(seed + i * 0.9) * 40 + i * 6;
      ctx.beginPath();
      ctx.moveTo(30, y);
      for (var x = 30; x <= 482; x += 18) {
        ctx.lineTo(x, y + Math.sin((x / 46) + seed + i) * 7);
      }
      ctx.stroke();
    }
    var tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = 4;
    return tex;
  }

  // 岛屿位置：大致沿路径分布
  var islandPositions = [
    new THREE.Vector3(-9, 1.6, 12),
    new THREE.Vector3(8, 0.8, 1),
    new THREE.Vector3(-8, 2.4, -11),
    new THREE.Vector3(7, 1.2, -25)
  ];

  var decoGeoms = [
    function () { return new THREE.IcosahedronGeometry(1.1, 0); },      // 折叠山海
    function () { return new THREE.TetrahedronGeometry(1.3, 0); },       // 回声几何
    function () { return new THREE.TorusKnotGeometry(0.8, 0.26, 96, 12); }, // 漂移群岛
    function () { return new THREE.BoxGeometry(1.5, 1.5, 1.5); }         // 静默立方
  ];

  for (var wi = 0; wi < 4; wi++) {
    var group = new THREE.Group();
    group.position.copy(islandPositions[wi]);

    // 作品卡片（面向路径方向的平面）
    var cardMat = new THREE.MeshStandardMaterial({
      map: makeCardTexture(wi),
      emissive: 0x123a36,
      emissiveIntensity: 0.55,
      roughness: 0.6,
      metalness: 0.15,
      side: THREE.DoubleSide
    });
    var card = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.9), cardMat);
    card.position.y = 2.3;
    card.lookAt(pathCurve.getPointAt((wi + 0.5) / 4)); // 朝向路径中段
    card.userData.workIndex = wi;
    group.add(card);
    cardMeshes.push(card);

    // 基座圆盘
    var base = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 3.0, 0.35, 24),
      new THREE.MeshStandardMaterial({ color: 0x171c28, roughness: 0.85 })
    );
    group.add(base);

    // 装饰几何（随作品主题不同）
    var deco = new THREE.Mesh(
      decoGeoms[wi](),
      new THREE.MeshStandardMaterial({
        color: wi % 2 === 0 ? ACCENT : WARM,
        emissive: wi % 2 === 0 ? 0x1d4d47 : 0x5c4316,
        emissiveIntensity: 0.5,
        roughness: 0.35,
        metalness: 0.55,
        wireframe: wi === 2
      })
    );
    deco.position.set(0, 0.9, -1.4);
    group.add(deco);
    group.userData.deco = deco;

    // 光柱点缀
    var beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 12, 12),
      new THREE.MeshBasicMaterial({ color: wi % 2 === 0 ? ACCENT : WARM })
    );
    beacon.position.set(0, 4.2, 0);
    group.add(beacon);

    scene.add(group);
    workGroups.push(group);
  }

  /* ---------- 环境：地面网格 + 星尘粒子 ---------- */
  var grid = new THREE.GridHelper(160, 80, 0x273043, 0x1a2130);
  grid.position.y = -1.2;
  scene.add(grid);

  var starCount = 900;
  var starPos = new Float32Array(starCount * 3);
  for (var s = 0; s < starCount; s++) {
    starPos[s * 3] = (Math.random() - 0.5) * 160;
    starPos[s * 3 + 1] = Math.random() * 40 + 4;
    starPos[s * 3 + 2] = (Math.random() - 0.5) * 160;
  }
  var starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  var stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0x8fa3c0, size: 0.14, transparent: true, opacity: 0.7
  }));
  scene.add(stars);

  /* ---------- 相机控制：滚动驱动 + WASD 偏移 ---------- */
  var scrollT = 0;          // 0..1，由页面滚动决定
  var targetScrollT = 0;
  var freeOffset = new THREE.Vector3(0, 0, 0); // WASD 自由偏移
  var focusIndex = -1;      // 聚焦某作品时相机停靠
  var keys = {};

  function pageProgress() {
    var doc = document.documentElement;
    var max = (doc.scrollHeight - window.innerHeight) || 1;
    return Math.min(Math.max(window.scrollY / max, 0), 1);
  }

  window.addEventListener('scroll', function () {
    targetScrollT = pageProgress();
    if (focusIndex !== -1) focusIndex = -1; // 滚动即解除聚焦停靠
  }, { passive: true });

  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeModal(); focusIndex = -1; return; }
    // 弹层打开时不处理漫游键
    if (overlay && !overlay.hidden) return;
    var k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd'].indexOf(k) !== -1) keys[k] = true;
  });
  window.addEventListener('keyup', function (e) {
    var k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd'].indexOf(k) !== -1) keys[k] = false;
  });

  function focusWork(index) {
    focusIndex = index;
  }

  /* ---------- Raycast：点击画布聚焦作品 ---------- */
  var raycaster = new THREE.Raycaster();
  var pointer = new THREE.Vector2();

  canvas.addEventListener('click', function (e) {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    var hits = raycaster.intersectObjects(cardMeshes);
    if (hits.length > 0) {
      var idx = hits[0].object.userData.workIndex;
      focusWork(idx);
      openModal(idx);
    }
  });

  // 悬停高亮 + 指针样式
  canvas.addEventListener('mousemove', function (e) {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    var hits = raycaster.intersectObjects(cardMeshes);
    cardMeshes.forEach(function (m) { m.material.emissiveIntensity = 0.55; });
    if (hits.length > 0) {
      hits[0].object.material.emissiveIntensity = 1.1;
      canvas.style.cursor = 'pointer';
    } else {
      canvas.style.cursor = 'default';
    }
  });

  /* ---------- 渲染循环 ---------- */
  var clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    var dt = Math.min(clock.getDelta(), 0.05);
    var t = clock.elapsedTime;

    // 滚动平滑插值
    scrollT += (targetScrollT - scrollT) * Math.min(dt * 3.2, 1);

    // WASD 偏移（相对相机朝向）
    if (!prefersReducedMotion) {
      var speed = 6 * dt;
      var dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      dir.y = 0; dir.normalize();
      var right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
      if (keys['w']) freeOffset.addScaledVector(dir, speed);
      if (keys['s']) freeOffset.addScaledVector(dir, -speed);
      if (keys['a']) freeOffset.addScaledVector(right, -speed);
      if (keys['d']) freeOffset.addScaledVector(right, speed);
      freeOffset.clampLength(0, 14);
    }

    var camPos, lookAt;
    if (focusIndex >= 0) {
      // 聚焦：停在对应岛屿卡片前
      var island = workGroups[focusIndex].position;
      camPos = new THREE.Vector3(island.x * 0.55, island.y + 3.4, island.z + 6.2);
      lookAt = new THREE.Vector3(island.x, island.y + 2.3, island.z);
    } else {
      // 漫游：沿曲线 + 自由偏移 + 轻微浮动
      var p = pathCurve.getPointAt(scrollT);
      var ahead = pathCurve.getPointAt(Math.min(scrollT + 0.04, 1));
      camPos = p.clone().add(freeOffset);
      camPos.y += Math.sin(t * 0.6) * 0.25;
      lookAt = ahead.clone().add(freeOffset.clone().multiplyScalar(0.4));
    }
    camera.position.lerp(camPos, prefersReducedMotion ? 1 : Math.min(dt * 4, 1));
    camera.lookAt(lookAt);

    // 装饰几何缓慢旋转 + 光点呼吸
    workGroups.forEach(function (g, i) {
      var deco = g.userData.deco;
      if (!prefersReducedMotion) {
        deco.rotation.y += dt * (0.25 + i * 0.1);
        deco.rotation.x += dt * 0.1;
      }
    });
    accentLight.position.copy(camera.position);
    stars.rotation.y += dt * 0.004;

    renderer.render(scene, camera);
  }

  /* ---------- 尺寸自适应 ---------- */
  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  /* ---------- 启动 ---------- */
  targetScrollT = pageProgress();
  scrollT = targetScrollT;
  animate();

  // 首帧渲染完成后隐藏载入层
  requestAnimationFrame(function () {
    if (loader) loader.classList.add('done');
  });
})();

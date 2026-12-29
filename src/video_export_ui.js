// 正片页面「导出视频」弹窗控制器（先预览再保存，防竞态令牌、串音自动规避）
export function initVideoExportModal(ctx) {
  const { performMp4Export, probeSupport, drawCoverTo, silenceMainAudio, getRecipient } = ctx;
  const $ = id => document.getElementById(id);
  const modal = $('video-modal');
  const btnOpen = $('btn-export-video');
  if (!modal || !btnOpen) return;

  const stageCanvas = $('video-stage-canvas');
  const resultVideo = $('video-result-video');
  const badge = $('video-stage-badge');
  const optionsRow = $('video-options-row');
  const progressRow = $('video-progress-row');
  const progressFill = $('video-progress-fill');
  const progressText = $('video-progress-text');
  const progressPct = $('video-progress-pct');
  const doneInfo = $('video-done-info');
  const errorTip = $('video-error-tip');
  const btnCloseX = $('video-close');
  const btnCloseBtm = $('video-close-btn');
  const btnStart = $('video-start-btn');
  const btnCancel = $('video-cancel-btn');
  const btnRetry = $('video-retry-btn');
  const btnSave = $('video-save-btn');
  const qualityBtns = Array.from(modal.querySelectorAll('.video-quality-btn'));
  const audioChk = $('video-with-audio');

  let state = 'idle'; // idle | running | done
  let runSeq = 0;
  let activeCancel = null;
  let lastBlobUrl = '';
  let selectedSize = { w: 1920, h: 1080 };

  function setQuality(w, h) {
    selectedSize = { w, h };
    for (const b of qualityBtns) {
      const bw = Number(b.getAttribute('data-w'));
      b.classList.toggle('active', bw === w);
    }
  }

  function showState(s) {
    state = s;
    optionsRow.style.display = s === 'idle' ? 'flex' : 'none';
    progressRow.style.display = s === 'running' ? 'block' : 'none';
    btnCloseBtm.style.display = s === 'idle' ? '' : 'none';
    btnStart.style.display = s === 'idle' ? '' : 'none';
    btnCancel.style.display = s === 'running' ? '' : 'none';
    btnRetry.style.display = s === 'done' ? '' : 'none';
    btnSave.style.display = s === 'done' ? '' : 'none';
    doneInfo.style.display = s === 'done' ? 'block' : 'none';

    if (s === 'done') {
      stageCanvas.style.display = 'none';
      resultVideo.style.display = 'block';
      badge.style.display = 'none';
    } else {
      resultVideo.style.display = 'none';
      stageCanvas.style.display = 'block';
      badge.style.display = '';
      badge.textContent = s === 'running' ? '● 正在逐帧绘制视频画面' : '成片预览封面 · 导出视频不含底部按钮';
    }
  }

  function refreshCover() {
    try {
      drawCoverTo(stageCanvas);
    } catch (e) {
      const g = stageCanvas.getContext('2d');
      g.fillStyle = '#140b18'; g.fillRect(0, 0, stageCanvas.width, stageCanvas.height);
    }
  }

  function clearResultVideo() {
    try { resultVideo.pause(); } catch (e) {}
    resultVideo.removeAttribute('src');
    try { resultVideo.load(); } catch (e) {}
    if (lastBlobUrl) { try { URL.revokeObjectURL(lastBlobUrl); } catch (e) {} lastBlobUrl = ''; }
  }

  function openModal(e) {
    if (e) e.stopPropagation();
    errorTip.style.display = 'none';
    clearResultVideo();
    refreshCover();
    showState('idle');
    modal.classList.add('show');
  }

  function closeModal() {
    runSeq++; // 使正在进行的 Promise 回调失效
    if (activeCancel) { activeCancel(); activeCancel = null; }
    modal.classList.remove('show');
    // 关闭时若后台还在跑最后一帧收尾，无需重播声音，保持安静
    silenceMainAudio();
  }

  btnOpen.addEventListener('click', openModal);
  btnCloseX.addEventListener('click', closeModal);
  btnCloseBtm.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  for (const b of qualityBtns) {
    b.addEventListener('click', () => {
      if (state !== 'idle') return;
      setQuality(Number(b.getAttribute('data-w')), Number(b.getAttribute('data-h')));
    });
  }

  btnCancel.addEventListener('click', () => {
    if (activeCancel) activeCancel();
  });

  btnRetry.addEventListener('click', () => {
    clearResultVideo();
    errorTip.style.display = 'none';
    refreshCover();
    showState('idle');
  });

  btnStart.addEventListener('click', async () => {
    errorTip.style.display = 'none';
    const mySeq = ++runSeq;
    setQuality(selectedSize.w, selectedSize.h);

    const support = await probeSupport();
    if (mySeq !== runSeq) return;
    if (!support.ok) {
      errorTip.textContent = support.reason || '当前浏览器不支持导出视频，请改用最新版 Chrome / Edge。';
      errorTip.style.display = 'block';
      return;
    }

    showState('idle'); // 确保预览 canvas 可见
    showState('running');
    progressFill.style.width = '0%';
    progressPct.textContent = '0%';
    progressText.textContent = '正在准备配乐与编码器…';

    const withAudio = !!(audioChk && audioChk.checked);
    const cancelledRef = { cancelled: false };
    activeCancel = () => { cancelledRef.cancelled = true; };

    try {
      const res = await performMp4Export({
        width: selectedSize.w,
        height: selectedSize.h,
        withAudio,
        resumeAudio: false,
        shouldCancel: () => cancelledRef.cancelled,
        onProgress: (info) => {
          if (mySeq !== runSeq) return;
          progressFill.style.width = `${info.percent}%`;
          progressPct.textContent = `${info.percent}%`;
          progressText.textContent = info.message || '正在生成视频…';
        },
        onPreviewFrame: (compCanvas) => {
          if (mySeq !== runSeq) return;
          const g = stageCanvas.getContext('2d');
          g.drawImage(compCanvas, 0, 0, stageCanvas.width, stageCanvas.height);
        },
      });
      activeCancel = null;
      if (mySeq !== runSeq) return;

      clearResultVideo();
      lastBlobUrl = URL.createObjectURL(new Blob([res.buffer], { type: 'video/mp4' }));
      resultVideo.src = lastBlobUrl;
      const sizeMb = (res.byteLength / 1024 / 1024).toFixed(1);
      const sec = (res.elapsedMs / 1000).toFixed(1);
      doneInfo.innerHTML = '';
      const line1 = document.createElement('div');
      line1.textContent = `已生成 ${res.width}×${res.height} 高清成片 · ${sizeMb} MB · ${res.hasAudio ? '含配乐与音效' : '纯画面无配乐'} · 耗时 ${sec} 秒。`;
      const line2 = document.createElement('div');
      line2.style.cssText = 'opacity:.68;font-size:12.5px;margin-top:4px;';
      line2.textContent = res.warning ? `${res.warning}。可点上方播放器试听确认，满意再保存。` : '点上方播放器播放试听确认效果，满意后点击下方「保存 MP4 视频」。';
      doneInfo.appendChild(line1); doneInfo.appendChild(line2);
      showState('done');
    } catch (err) {
      activeCancel = null;
      if (mySeq !== runSeq) return;
      refreshCover();
      showState('idle');
      if (!(err && (err.cancelled || err.message === 'CANCELLED'))) {
        errorTip.textContent = '导出未完成：' + String(err && err.message || err);
        errorTip.style.display = 'block';
      } else {
        errorTip.textContent = '已取消本次导出。';
        errorTip.style.display = 'block';
      }
    }
  });

  btnSave.addEventListener('click', () => {
    if (!lastBlobUrl) return;
    const to = String(getRecipient() || '').replace(/[\\/:*?"<>|]/g, '').trim();
    const a = document.createElement('a');
    a.href = lastBlobUrl;
    a.download = to ? `新岁来信-致${to}.mp4` : '新岁来信-新岁祝福.mp4';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { try { document.body.removeChild(a); } catch (e) {} }, 200);
  });

  // 弹窗内播放成片时自动把正片声音静音，防止双重音乐叠在一起
  resultVideo.addEventListener('play', () => silenceMainAudio());

  setQuality(1920, 1080);
  return { openModal };
}

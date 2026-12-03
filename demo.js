function formatClock(time) {
  const seconds = Math.floor(time + 0.0001);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const remainder = String(seconds % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${remainder}` : `${minutes}:${remainder}`;
}

function formatGap(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const remainder = seconds % 60;
  return [hours && `${hours} h`, minutes && `${minutes} min`, remainder && `${remainder} s`].filter(Boolean).join(' ');
}

function interpolateTimeline(value, from, to) {
  if (value <= from[0]) return to[0];
  if (value >= from.at(-1)) return to.at(-1);

  const right = from.findIndex((stop) => stop >= value);
  const left = right - 1;
  const fraction = (value - from[left]) / (from[right] - from[left]);
  return to[left] + fraction * (to[right] - to[left]);
}

function createDemoController(demo, prefix = '') {
  const part = (id) => demo.querySelector(`#${prefix}${id}`);
  const moments = [...demo.querySelectorAll('.source-excerpt')];
  const queryTime = Number(moments.at(-1).dataset.end);
  const markerTimes = moments.map(({ dataset }) =>
    Number(dataset.markerTime ?? (dataset.event === 'query' ? queryTime : dataset.start)));
  const timeStops = [0, ...markerTimes];
  let positionStops = timeStops;
  const player = part('pencil-player');
  const outgoingFrame = part('pencil-outgoing');
  const playButton = part('pencil-play');
  const progress = part('pencil-progress');
  const seek = part('pencil-seek');
  const status = part('pencil-status');
  const eventTime = part('event-time');
  const intro = part('pencil-intro');
  const jumpOverlay = part('pencil-jump');
  const watchCue = part('pencil-watch-cue');
  const hasWatchCue = Boolean(watchCue.textContent);
  const r1Tab = part('pencil-r1');
  const r2Tab = part('pencil-r2');
  const eventQuestion = part('event-question');
  const confirmEvent = part('confirm-event');
  const continueR2 = part('continue-r2');
  const r1Status = part('r1-status');
  const r1Answer = part('r1-answer');
  const r1Review = part('r1-review');
  const r1Events = part('r1-events');
  const eventFeedback = part('event-feedback');
  const initialEventFeedback = eventFeedback.textContent;
  const detailQuestion = part('detail-question');
  const detailChoices = part('detail-choices');
  const detailOptions = [...detailChoices.querySelectorAll('input')];
  const optionEvidence = [...detailChoices.querySelectorAll('.option-evidence')];
  const replayButtons = new Map();
  const checkDetail = part('check-detail');
  const answerSummary = part('answer-summary');
  const recallInterval = part('pencil-recall-interval');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  let phase = 'watch';
  let isRetry = false;
  let chapterIndex = 0;
  let sourceTime = 0;
  let playSequence = true;
  let jump;
  let pendingClipOffset;
  let resumeAfterSeek;
  let seekingWithPointer = false;

  function timelinePercent(position) {
    return `${position / queryTime * 100}%`;
  }

  function timelinePosition(time) {
    return interpolateTimeline(time, timeStops, positionStops);
  }

  function updateTimelineCursor() {
    const position = timelinePosition(sourceTime);
    progress.style.setProperty('--position', timelinePercent(position));
    seek.valueAsNumber = position;
  }

  function spaceTimelineMarkers() {
    const width = progress.clientWidth;
    if (!width) return;

    const markerWidth = moments[0].offsetWidth;
    const startInset = markerWidth;
    const markerGap = markerWidth + 8;
    let nextPosition = startInset;
    const markerPositions = moments.map((moment, index) => {
      const originalPosition = markerTimes[index] / queryTime * width;
      // Keep enough room for later markers and leave Query at the end of the track.
      const rightLimit = width - (moments.length - index - 1) * markerGap;
      const position = Math.min(rightLimit, Math.max(nextPosition, originalPosition));
      const trackPosition = position / width * queryTime;
      moment.style.left = timelinePercent(trackPosition);
      moment.toggleAttribute('data-tooltip-start', position < 80);
      moment.toggleAttribute('data-tooltip-end', width - position < 80);
      nextPosition = position + markerGap;
      return trackPosition;
    });
    // Use the same stops for the markers, the playhead, and the draggable range.
    positionStops = [0, ...markerPositions];
    updateTimelineCursor();
    if (jump?.frame !== undefined) {
      progress.style.setProperty('--jump-origin', timelinePercent(timelinePosition(jump.trailStart)));
    }
  }

  function displayTime(time) {
    sourceTime = time;
    const wholeSeconds = Math.floor(time + 0.0001);
    const clock = formatClock(time);
    eventTime.textContent = clock;
    eventTime.dateTime = `PT${wholeSeconds}S`;
    updateTimelineCursor();
    progress.toggleAttribute('data-at-query', time === queryTime);
    seek.setAttribute('aria-valuetext', clock);
  }

  function pulseMarker(moment, delay = 0) {
    if (reduceMotion.matches) return;
    const signal = moment.querySelector('.timeline-signal');
    for (const animation of signal.getAnimations()) animation.cancel();
    signal.animate([
      { opacity: 0.85, scale: 0.75 },
      { opacity: 0, scale: 2.15 },
    ], { duration: 560, delay, easing: 'ease-out' });
  }

  function pulseOutline(element, color, delay = 0) {
    if (reduceMotion.matches) return;
    element.animate([
      { boxShadow: '0 0 0 0 transparent' },
      { boxShadow: `0 0 0 3px color-mix(in srgb, ${color} 36%, transparent)`, offset: 0.25 },
      { boxShadow: '0 0 0 7px transparent' },
    ], { duration: 620, delay, easing: 'ease-out' });
  }

  function pulseEvidence(moment, delay = 0) {
    pulseMarker(moment, delay);
    pulseOutline(replayButtons.get(moment), 'var(--event-color)', delay);
  }

  function updateWatchCue() {
    const { event, clip } = moments[chapterIndex].dataset;
    watchCue.hidden = !(hasWatchCue && (event === 'target' || event === 'related')
      && resumeAfterSeek === undefined && pendingClipOffset === undefined && player.getAttribute('src') === clip
      && player.readyState >= player.HAVE_CURRENT_DATA && !player.seeking && !player.ended);
  }

  function updateSourceTime() {
    updateWatchCue();
    if (!intro.hidden || jump || resumeAfterSeek !== undefined || pendingClipOffset !== undefined || player.seeking) return;
    const { start, end } = moments[chapterIndex].dataset;
    displayTime(Math.min(Number(start) + player.currentTime, Number(end)));
  }

  function playbackComplete() {
    return player.ended || sourceTime === queryTime;
  }

  function updatePlayButton() {
    if (!player.paused || jump?.frame !== undefined) {
      playButton.textContent = 'Pause';
    } else if (jump) {
      playButton.textContent = 'Resume video';
    } else if (playbackComplete()) {
      playButton.textContent = playSequence ? 'Replay video' : 'Replay clip';
    } else {
      playButton.textContent = !intro.hidden || player.currentTime === 0 ? 'Play video' : 'Resume video';
    }
  }

  function applyClipOffset() {
    if (pendingClipOffset === undefined || player.readyState < player.HAVE_CURRENT_DATA) return;

    const offset = Math.min(pendingClipOffset, player.duration);
    // The local preview may serve the whole MP4, so the offset can become seekable after loading starts.
    const ranges = player.seekable;
    const lastRange = ranges.length - 1;
    if (lastRange < 0 || offset > ranges.end(lastRange)) return;

    pendingClipOffset = undefined;
    if (player.currentTime !== offset) player.currentTime = offset;
  }

  function loadClip(moment, offset = 0) {
    pendingClipOffset = offset > 0 ? offset : undefined;
    if (pendingClipOffset !== undefined) player.preload = 'auto';
    if (player.getAttribute('src') !== moment.dataset.clip) {
      watchCue.hidden = true;
      player.src = moment.dataset.clip;
      player.load();
    }
    if (pendingClipOffset !== undefined) applyClipOffset();
    else if (player.currentTime !== 0) player.currentTime = 0;
  }

  function resumePlayer() {
    player.play().catch((error) => {
      if (error.name !== 'AbortError') status.textContent = 'Press Play to continue video playback.';
    });
  }

  function clearJump() {
    cancelAnimationFrame(jump?.frame);
    jump = undefined;
    outgoingFrame.hidden = true;
    outgoingFrame.style.removeProperty('opacity');
    jumpOverlay.hidden = true;
    jumpOverlay.removeAttribute('data-preview-ready');
    jumpOverlay.removeAttribute('data-revealing');
    progress.removeAttribute('data-jump-direction');
  }

  function captureOutgoingFrame() {
    if (reduceMotion.matches || player.readyState < player.HAVE_CURRENT_DATA || !player.videoWidth) return;

    const context = outgoingFrame.getContext('2d');
    if (!context) return;
    outgoingFrame.width = player.videoWidth;
    outgoingFrame.height = player.videoHeight;
    context.drawImage(player, 0, 0);
    outgoingFrame.hidden = false;
    jumpOverlay.setAttribute('data-preview-ready', '');
  }

  function revealClip() {
    updateWatchCue();
    if (jumpOverlay.hidden || player.seeking || player.readyState < player.HAVE_CURRENT_DATA) return;
    if (jump) {
      const nextClip = moments[jump.index].dataset.clip;
      if (jumpOverlay.hasAttribute('data-transition') && player.getAttribute('src') === nextClip && player.currentTime === 0) {
        jump.nextFrameAt ??= jump.elapsed;
        jumpOverlay.setAttribute('data-preview-ready', '');
      }
      return;
    }
    outgoingFrame.hidden = true;
    if (reduceMotion.matches) {
      clearJump();
    } else {
      jumpOverlay.setAttribute('data-revealing', '');
    }
  }

  function playExcerpt(index, { offset = 0, autoplay = true, keepCover = false } = {}) {
    if (keepCover) {
      jump = undefined;
    } else {
      clearJump();
    }
    chapterIndex = index;
    for (const [position, moment] of moments.entries()) {
      moment.setAttribute('aria-pressed', String(position === index));
    }
    loadClip(moments[index], offset);
    displayTime(Number(moments[index].dataset.start) + offset);
    revealClip();
    if (autoplay) {
      const moment = moments[index];
      if (!playSequence && replayButtons.has(moment)) {
        pulseEvidence(moment);
      } else if (keepCover || !playSequence) {
        pulseMarker(moment);
      }
      status.textContent = `Playing clip ${index + 1} of ${moments.length}`;
      resumePlayer();
    } else {
      status.textContent = `Paused at ${formatClock(sourceTime)}`;
      updatePlayButton();
    }
  }

  function stepJump(now) {
    if (jump.previous !== undefined) jump.elapsed += now - jump.previous;
    jump.previous = now;
    const fraction = Math.min(jump.elapsed / jump.durationMs, 1);
    if (!reduceMotion.matches) {
      displayTime(jump.from + (jump.to - jump.from) * fraction);
      if (!outgoingFrame.hidden && jump.nextFrameAt !== undefined) {
        const blendStart = Math.max(250, jump.nextFrameAt);
        const blend = Math.max(0, Math.min(1, (jump.elapsed - blendStart) / 900));
        outgoingFrame.style.opacity = String(1 - blend);
      }
    }
    if (fraction === 1) {
      progress.removeAttribute('data-jump-direction');
      playExcerpt(jump.index, { keepCover: true });
      return;
    }
    jump.frame = requestAnimationFrame(stepJump);
  }

  function runJump() {
    jumpOverlay.textContent = jump.label;
    jumpOverlay.setAttribute('data-transition', '');
    player.preload = 'auto';
    loadClip(moments[jump.index]);
    revealClip();
    jump.trailStart = sourceTime;
    progress.style.setProperty('--jump-origin', timelinePercent(timelinePosition(jump.trailStart)));
    progress.dataset.jumpDirection = jump.to > jump.from ? 'forward' : 'backward';
    jump.frame = requestAnimationFrame(stepJump);
  }

  function pauseJump() {
    cancelAnimationFrame(jump.frame);
    jump.frame = undefined;
    jump.previous = undefined;
    progress.removeAttribute('data-jump-direction');
    status.textContent = 'Paused during the time jump';
  }

  function startJump(index, { autoplay = true, blendFromPrevious = false, durationMs = 2000 } = {}) {
    const from = sourceTime;
    const to = Number(moments[index].dataset.start);
    const gap = Math.round(Math.abs(to - from));
    clearJump();
    if (gap === 0) {
      playExcerpt(index, { autoplay });
      return;
    }

    player.pause();
    for (const moment of moments) moment.setAttribute('aria-pressed', 'false');
    const forward = to > from;
    const duration = formatGap(gap);
    const label = forward ? `⏩ +${duration}` : `⏪ −${duration}`;
    jump = { from, to, index, elapsed: 0, durationMs, label };
    if (blendFromPrevious) captureOutgoingFrame();
    jumpOverlay.hidden = false;
    if (autoplay) {
      status.textContent = forward ? `Skipping ${duration}` : `Back ${duration}`;
      runJump();
    } else {
      jumpOverlay.textContent = `Next clip → ${formatClock(to)}`;
      jumpOverlay.removeAttribute('data-transition');
      status.textContent = 'Press Play to continue';
    }
    updatePlayButton();
  }

  function preparePlayback() {
    clearJump();
    player.pause();
    chapterIndex = 0;
    playSequence = true;
    intro.hidden = false;
    loadClip(moments[0]);
    for (const moment of moments) {
      moment.setAttribute('aria-pressed', 'false');
      for (const animation of moment.querySelector('.timeline-signal').getAnimations()) animation.cancel();
    }
    displayTime(0);
    status.textContent = '';
    updatePlayButton();
  }

  function updateR1Confirmation() {
    const hasAnswer = Boolean(eventQuestion.querySelector('input:checked'));
    const canConfirm = phase === 'round1';
    confirmEvent.disabled = !canConfirm || !hasAnswer;
    if (isRetry) {
      r1Status.textContent = 'Answer now or replay the video.';
      return;
    }
    r1Status.textContent = canConfirm
      ? hasAnswer ? 'Query reached. Confirm your answer.' : 'Query reached. Choose Yes or No.'
      : 'Choose while you watch. Confirm at Query time.';
  }

  function showR1Review(confirmed) {
    r1Answer.disabled = confirmed;
    r1Review.hidden = !confirmed;
    r1Status.hidden = confirmed;
    confirmEvent.hidden = confirmed;
    continueR2.hidden = !confirmed;
  }

  function reachQuery() {
    displayTime(queryTime);
    status.textContent = 'Paused at Query';
    updatePlayButton();
    pulseMarker(moments.at(-1));
    if (phase !== 'watch') return;

    phase = 'round1';
    updateR1Confirmation();
    const focusTarget = confirmEvent.disabled ? eventQuestion.querySelector('legend') : confirmEvent;
    focusTarget.focus();
    pulseOutline(confirmEvent.disabled ? focusTarget.querySelector('.question-badge') : confirmEvent, '#7453ae');
  }

  function commitSeek() {
    if (resumeAfterSeek === undefined) return;

    const autoplay = resumeAfterSeek;
    resumeAfterSeek = undefined;
    const time = sourceTime;
    if (time === 0 && !autoplay) {
      preparePlayback();
      return;
    }

    playSequence = true;
    intro.hidden = true;
    if (time === queryTime) {
      const lastIndex = moments.length - 1;
      playExcerpt(lastIndex, { offset: queryTime - Number(moments[lastIndex].dataset.start), autoplay: false });
      reachQuery();
      return;
    }

    // A short clip can occupy only one pixel. Give its marker a wider pointer hit area.
    const tolerance = seekingWithPointer ? 4 * queryTime / progress.clientWidth : 0;
    const position = timelinePosition(time);
    const exactIndex = moments.findIndex(({ dataset }) => time >= Number(dataset.start) && time <= Number(dataset.end));
    const index = exactIndex === -1
      ? moments.findIndex(({ dataset }) => position <= timelinePosition(Number(dataset.end)) + tolerance)
      : exactIndex;
    const { start, end } = moments[index].dataset;
    if (position < timelinePosition(Number(start)) - tolerance) {
      startJump(index, { autoplay: false });
      return;
    }

    const offset = time >= Number(start) && time <= Number(end) ? time - Number(start) : 0;
    playExcerpt(index, { offset, autoplay });
  }

  seek.addEventListener('pointerdown', () => { seekingWithPointer = true; });
  seek.addEventListener('keydown', () => { seekingWithPointer = false; });
  seek.addEventListener('input', () => {
    if (resumeAfterSeek === undefined) {
      resumeAfterSeek = !player.paused || jump?.frame !== undefined;
      pendingClipOffset = undefined;
      watchCue.hidden = true;
      clearJump();
      player.pause();
      status.textContent = 'Seeking…';
    }
    displayTime(interpolateTimeline(seek.valueAsNumber, positionStops, timeStops));
  });
  seek.addEventListener('change', commitSeek);
  seek.addEventListener('blur', commitSeek);
  seek.addEventListener('pointercancel', commitSeek);

  playButton.addEventListener('click', () => {
    if (jump) {
      if (jump.frame === undefined) {
        runJump();
        status.textContent = 'Moving through the source timeline';
      } else {
        pauseJump();
      }
      updatePlayButton();
      return;
    }
    if (!player.paused) {
      player.pause();
      status.textContent = 'Paused';
      return;
    }
    if (playbackComplete()) {
      if (!playSequence) {
        playExcerpt(chapterIndex);
        return;
      }
      preparePlayback();
    }
    if (!intro.hidden) {
      intro.hidden = true;
      startJump(0);
    } else {
      status.textContent = `Playing clip ${chapterIndex + 1} of ${moments.length}`;
      resumePlayer();
    }
  });

  function setEventLabel(label, moment) {
    label.dataset.event = moment.dataset.event;
    label.append(moment.querySelector('.timeline-symbol').cloneNode(true), moment.getAttribute('aria-label'));
  }

  function replayMoment(index) {
    if (phase !== 'answered') return;
    playSequence = false;
    intro.hidden = true;
    startJump(index, { durationMs: 500 });
  }

  for (const [index, moment] of moments.entries()) {
    const signal = document.createElement('span');
    signal.className = 'timeline-signal';
    signal.setAttribute('aria-hidden', 'true');
    moment.prepend(signal);
    moment.addEventListener('click', () => replayMoment(index));
    if (!moment.dataset.answer) continue;

    const label = document.createElement('li');
    label.className = 'event-label';
    setEventLabel(label, moment);
    r1Events.append(label);

    const replayButton = detailChoices.querySelector(`[data-replay-event="${moment.dataset.answer}"]`);
    replayButtons.set(moment, replayButton);
    setEventLabel(replayButton, moment);
    replayButton.setAttribute('aria-label', `Replay ${moment.getAttribute('aria-label')}`);
    replayButton.addEventListener('click', () => {
      replayMoment(index);
      player.scrollIntoView({ block: 'nearest' });
    });
  }

  player.addEventListener('timeupdate', updateSourceTime);
  player.addEventListener('play', updatePlayButton);
  player.addEventListener('pause', updatePlayButton);
  player.addEventListener('seeking', updateWatchCue);
  player.addEventListener('seeked', updatePlayButton);
  player.addEventListener('loadeddata', () => {
    applyClipOffset();
    revealClip();
  });
  player.addEventListener('progress', applyClipOffset);
  player.addEventListener('canplaythrough', applyClipOffset);
  player.addEventListener('seeked', () => {
    applyClipOffset();
    updateSourceTime();
    revealClip();
  });
  player.addEventListener('playing', revealClip);
  jumpOverlay.addEventListener('transitionend', (event) => {
    if (event.propertyName === 'opacity') clearJump();
  });
  player.addEventListener('error', () => {
    pendingClipOffset = undefined;
    clearJump();
    status.textContent = 'This clip could not be loaded.';
  });
  player.addEventListener('ended', () => {
    if (resumeAfterSeek !== undefined || demo.closest('[hidden]')) return;
    updateSourceTime();
    if (playSequence && chapterIndex < moments.length - 1) {
      startJump(chapterIndex + 1, { blendFromPrevious: true });
      return;
    }

    player.pause();
    updatePlayButton();
    if (chapterIndex === moments.length - 1) {
      reachQuery();
    } else {
      status.textContent = 'Clip ended';
    }
  });

  eventQuestion.addEventListener('change', () => {
    eventFeedback.hidden = true;
    updateR1Confirmation();
  });

  eventQuestion.addEventListener('submit', (event) => {
    event.preventDefault();
    if (phase !== 'round1') return;
    const answer = new FormData(eventQuestion).get('answer');
    if (answer === 'no') {
      eventFeedback.hidden = false;
      return;
    }
    if (answer !== 'yes') return;

    phase = 'r1confirmed';
    showR1Review(true);
    if (!reduceMotion.matches) {
      const pathDuration = 780;
      for (const [index, path] of [...r1Review.querySelectorAll('.r1-flow')].entries()) {
        path.animate([
          { strokeDashoffset: '12', opacity: 0 },
          { strokeDashoffset: '0', opacity: 1, offset: 0.11 },
          { strokeDashoffset: '-100', opacity: 1 },
        ], { duration: pathDuration, delay: index * 135 });
      }
      pulseOutline(r1Review.querySelector('.r1-verdict'), '#24593f', pathDuration + 60);
    }
    continueR2.focus();
  });

  continueR2.addEventListener('click', () => {
    if (phase !== 'r1confirmed') return;
    phase = 'round2';
    continueR2.hidden = true;
    r2Tab.disabled = false;
    r2Tab.click();
    detailQuestion.querySelector('legend').focus();
  });

  detailQuestion.addEventListener('submit', (event) => {
    event.preventDefault();
    if (phase !== 'round2') return;

    for (const moment of moments) moment.removeAttribute('aria-disabled');

    phase = 'answered';
    for (const option of detailOptions) option.disabled = true;
    for (const evidence of optionEvidence) evidence.hidden = false;
    detailChoices.dataset.revealed = 'true';
    checkDetail.hidden = true;
    answerSummary.hidden = false;
    recallInterval.focus();
    for (const [index, moment] of [...replayButtons.keys()].entries()) {
      pulseEvidence(moment, index * 150);
    }
  });

  function resetDemo({ retry = false } = {}) {
    eventQuestion.reset();
    detailQuestion.reset();
    phase = retry ? 'round1' : 'watch';
    isRetry = retry;
    eventFeedback.textContent = retry ? 'Try again, or replay the video.' : initialEventFeedback;
    eventFeedback.hidden = true;
    showR1Review(false);
    for (const option of detailOptions) option.disabled = false;
    for (const evidence of optionEvidence) evidence.hidden = true;
    delete detailChoices.dataset.revealed;
    checkDetail.hidden = false;
    answerSummary.hidden = true;
    for (const moment of moments) moment.setAttribute('aria-disabled', 'true');
    updateR1Confirmation();
    r1Tab.click();
    r2Tab.disabled = true;
    preparePlayback();
  }

  part('retry').addEventListener('click', () => {
    resetDemo({ retry: true });
    eventQuestion.querySelector('legend').focus();
  });

  let initialized = false;
  return {
    activate() {
      resetDemo();
      spaceTimelineMarkers();
      if (initialized) return;
      if ('ResizeObserver' in window) new ResizeObserver(spaceTimelineMarkers).observe(progress);
      initialized = true;
    },
    deactivate() {
      pendingClipOffset = undefined;
      resumeAfterSeek = undefined;
      seekingWithPointer = false;
      clearJump();
      player.pause();
    },
  };
}

function createDemoPanel(template, example, tab) {
  const demo = template.cloneNode(true);
  demo.id = tab.getAttribute('aria-controls');
  demo.setAttribute('aria-labelledby', tab.id);
  demo.hidden = true;
  const part = (id) => demo.querySelector(`#${id}`);
  const queryTime = example.clips.at(-1).end;

  part('demo-title').textContent = example.title;
  part('pencil-player').setAttribute('aria-label', `Selected clips. ${example.title}`);
  part('pencil-watch-cue').textContent = example.watchCue ?? '';
  part('pencil-seek').max = queryTime;
  const queryClock = demo.querySelector('.source-timeline-heading .query-time time');
  queryClock.textContent = formatClock(queryTime);
  queryClock.dateTime = `PT${queryTime}S`;

  const track = part('pencil-progress');
  const markerTemplate = track.querySelector('.source-excerpt');
  for (const marker of track.querySelectorAll('.source-excerpt')) marker.remove();
  const eventNames = { target: 'Target event', related: 'Related event', query: 'Query time' };
  for (const clip of example.clips) {
    const marker = markerTemplate.cloneNode(true);
    marker.setAttribute('aria-label', `${eventNames[clip.event]} · ${formatClock(clip.markerTime)}`);
    marker.dataset.event = clip.event;
    marker.dataset.start = clip.start;
    marker.dataset.end = clip.end;
    marker.dataset.markerTime = clip.markerTime;
    marker.dataset.clip = clip.src;
    delete marker.dataset.answer;
    if (clip.option) marker.dataset.answer = clip.option;
    track.append(marker);
  }

  for (const [form, question] of [['event-question', example.r1], ['detail-question', example.r2]]) {
    const legend = part(form).querySelector('legend');
    legend.replaceChildren(legend.querySelector('.question-badge'), ` ${question}`);
  }
  part('r1-events').setAttribute('aria-label', 'Events that support Yes');
  part('r1-support').textContent = 'Any one of these events supports “Yes” in R1.';
  part('pencil-recall-interval').querySelector('strong').textContent = formatGap(example.recallSeconds);
  const options = part('detail-choices').querySelector('.choices');
  const optionTemplates = {
    target: options.querySelector('[data-role="target"]'),
    distractor: options.querySelector('[data-role="distractor"]'),
    other: options.querySelector('.detail-choice:not([data-role])'),
  };
  options.replaceChildren(...example.options.map((option, index) => {
    const clip = example.clips.find((item) => item.option === option.id);
    const role = option.correct ? 'target' : clip ? 'distractor' : 'other';
    const choice = optionTemplates[role].cloneNode(true);
    const label = choice.querySelector('label');
    const input = label.querySelector('input');
    const check = label.querySelector('.answer-check');
    input.value = option.id;
    input.required = index === 0;
    label.replaceChildren(input, ` ${option.text}`);
    if (check) label.append(' ', check);
    if (clip) choice.querySelector('.evidence-replay').dataset.replayEvent = option.id;
    return choice;
  }));

  demo.querySelector('noscript').remove();
  const prefix = `${example.id}-`;
  for (const element of demo.querySelectorAll('[id]')) element.id = prefix + element.id;
  for (const attribute of ['aria-controls', 'aria-labelledby', 'aria-describedby']) {
    for (const element of demo.querySelectorAll(`[${attribute}]`)) {
      const ids = element.getAttribute(attribute).split(/\s+/).map((id) => prefix + id);
      element.setAttribute(attribute, ids.join(' '));
    }
  }
  return demo;
}

const pencilDemo = document.querySelector('#pencil-demo');
const exampleTabs = document.querySelector('#demo .demo-example-tabs');
const demoControllers = new Map();
for (const [index, example] of echoDemoCases.entries()) {
  const tab = exampleTabs.firstElementChild.cloneNode();
  tab.id = `${example.id}-tab`;
  tab.textContent = `Demo ${index + 2}`;
  tab.setAttribute('aria-selected', 'false');
  tab.setAttribute('aria-controls', `${example.id}-demo`);
  tab.tabIndex = -1;
  const panel = createDemoPanel(pencilDemo, example, tab);
  exampleTabs.append(tab);
  pencilDemo.parentElement.append(panel);
  demoControllers.set(panel, createDemoController(panel, `${example.id}-`));
}
demoControllers.set(pencilDemo, createDemoController(pencilDemo));

for (const tabList of document.querySelectorAll('[data-demo-tabs]')) {
  const tabs = [...tabList.querySelectorAll('[role="tab"]')];
  const panelFor = (tab) => document.getElementById(tab.getAttribute('aria-controls'));
  const isExamplePicker = tabList.classList.contains('example-picker');

  function selectTab(tab) {
    const selected = tabs.find((item) => item.getAttribute('aria-selected') === 'true');
    if (tab.disabled || tab === selected) return;

    const panel = panelFor(selected);
    const controller = demoControllers.get(panel);
    if (controller) controller.deactivate();
    else for (const video of panel.querySelectorAll('video')) video.pause();

    selected.setAttribute('aria-selected', 'false');
    selected.tabIndex = -1;
    panel.hidden = true;
    tab.setAttribute('aria-selected', 'true');
    tab.tabIndex = 0;
    const nextPanel = panelFor(tab);
    nextPanel.hidden = false;
    demoControllers.get(nextPanel)?.activate();
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      selectTab(tab);
      if (!isExamplePicker || tab.disabled) return;

      const panel = panelFor(tab);
      const { top, bottom } = panel.getBoundingClientRect();
      if (top < 0 || bottom > window.innerHeight) panel.scrollIntoView({ block: 'center' });
    });
    tab.addEventListener('keydown', (event) => {
      const enabledTabs = tabs.filter((item) => !item.disabled);
      const index = enabledTabs.indexOf(tab);
      let next;
      switch (event.key) {
        case 'ArrowLeft': next = (index + enabledTabs.length - 1) % enabledTabs.length; break;
        case 'ArrowRight': next = (index + 1) % enabledTabs.length; break;
        case 'Home': next = 0; break;
        case 'End': next = enabledTabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      selectTab(enabledTabs[next]);
      enabledTabs[next].focus();
    });
  });
}

demoControllers.get(pencilDemo).activate();

for (const cueTrack of document.querySelectorAll('.example-media track[kind="metadata"]')) {
  const video = cueTrack.parentElement;
  const label = video.parentElement.querySelector('.example-event-label');
  const track = cueTrack.track;
  let started = false;

  function updateEventLabel() {
    const cue = track.activeCues?.[0];
    label.hidden = !started || !cue;
    if (label.hidden) return;

    label.dataset.event = cue.id;
    label.textContent = cue.text;
  }

  track.addEventListener('cuechange', updateEventLabel);
  cueTrack.addEventListener('load', updateEventLabel);
  video.addEventListener('play', () => {
    started = true;
    track.mode = 'hidden';
    updateEventLabel();
  });
  video.addEventListener('ended', () => {
    started = false;
    updateEventLabel();
  });
}

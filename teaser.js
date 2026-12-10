(() => {
  const teaser = document.querySelector('#phone-teaser');
  const siteHeader = document.querySelector('.site-header');
  const controls = teaser.querySelector('.teaser-controls');
  const previousButton = controls.querySelector('.teaser-previous');
  const playButton = controls.querySelector('.teaser-play');
  const nextButton = controls.querySelector('.teaser-next');
  const playIcons = [...playButton.querySelectorAll('[data-play-icon]')];
  const chapters = [...controls.querySelectorAll('.teaser-steps button')];
  const panels = [...teaser.querySelectorAll('.teaser-headings, .teaser-narration')]
    .map((region) => [...region.querySelectorAll('.teaser-panel')]);
  const events = [...teaser.querySelectorAll('.teaser-event')];
  const eventShots = events.map((event) => event.querySelector('.teaser-shot'));
  const timingLabels = [...teaser.querySelectorAll(
    '.teaser-timing-roles, .teaser-track, .teaser-event > strong, .teaser-event > .timeline-symbol'
  )];
  const twoTurnDesign = teaser.querySelector('.teaser-protocol');
  const twoTurnLinks = [...twoTurnDesign.querySelectorAll('.teaser-protocol-links path')];
  const r1 = teaser.querySelector('.teaser-r1');
  const r2 = teaser.querySelector('.teaser-r2');
  const evidencePanels = [r1, r2];
  const evidencePaths = evidencePanels.map((panel) => [...panel.querySelectorAll('.teaser-links path')]);
  const evidenceSignals = evidencePanels.map((panel) => panel.querySelector('.teaser-evidence-signal'));
  const r1Answer = r1.querySelector('.teaser-yes');
  const r2GroundedOptions = [...r2.querySelectorAll('.teaser-options [data-event]')];
  const streamFrames = teaser.querySelector('.teaser-stream-frames');
  const streamQuestion = teaser.querySelector('.teaser-stream-question');
  const streamMarkers = [...teaser.querySelectorAll('.teaser-stream-marker')];
  const conceptMarks = [...teaser.querySelectorAll(
    '.teaser-event, .teaser-definitions > div, .teaser-timing-roles > span, .teaser-timing-cue, .teaser-timing-question'
  )];
  const timingTransitionDuration = 780;
  const highlightDuration = 3700;
  const relatedEventHold = 2000;
  const timingHighlights = [
    { event: 'target', end: highlightDuration },
    { event: 'related', end: 2 * highlightDuration + relatedEventHold },
    { event: 'query', end: 3 * highlightDuration + relatedEventHold },
  ];
  const intervalDuration = 1680;
  const intervalStart = timingHighlights.at(-1).end;
  const twoTurnHistoryDuration = 1050;
  const twoTurnLinkDuration = 550;
  const twoTurnFocusDuration = 3000;
  const twoTurnR1At = twoTurnHistoryDuration + 2 * twoTurnLinkDuration;
  const twoTurnR2At = twoTurnR1At + twoTurnFocusDuration;
  const twoTurnLinkStarts = [twoTurnHistoryDuration, twoTurnR1At - twoTurnLinkDuration, twoTurnR2At - twoTurnLinkDuration];
  const evidenceEventDuration = 1650;
  const evidenceLinkDuration = 1000;
  const evidenceArrivalDuration = 340;
  const durations = [9000, intervalStart + intervalDuration, twoTurnR2At + twoTurnFocusDuration, 5600, 7600];
  const chapterHolds = [5000, 5000, 5000, 3000, 0];
  const historyStops = [
    { arrive: 0, leave: 720, position: 0 },
    { arrive: 1400, leave: 2600, position: 0.25 },
    { arrive: 3400, leave: 4680, position: 0.50 },
    { arrive: 5500, leave: 6570, position: 0.75 },
    { arrive: 7300, leave: durations[0], position: 1 },
  ];
  for (const event of events) {
    const frame = document.createElement('li');
    frame.className = 'teaser-stream-frame';
    frame.setAttribute('aria-hidden', 'true');
    const shot = document.createElement('div');
    shot.className = 'teaser-stream-shot';
    shot.append(event.querySelector('img').cloneNode());
    const caption = document.createElement('span');
    caption.textContent = event.querySelector('strong').textContent;
    frame.append(shot, caption);
    streamFrames.append(frame);
  }
  const frames = [...streamFrames.children];
  const historyShots = frames.slice(1).map((frame) => frame.querySelector('.teaser-stream-shot'));
  streamMarkers.forEach((marker, index) => {
    marker.style.setProperty('--marker-position', `${historyStops[index + 1].position * 100}%`);
  });
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  let step = reduceMotion.matches ? 1 : 0;
  let elapsed = 0;
  let playing = false;
  let playSequence = true;
  let hasFinishedSequence = false;
  let autoplayPending = !reduceMotion.matches;
  let previewing = reduceMotion.matches;
  let finished = false;
  let inView = false;
  let visibilityFrame;
  let frameId;
  let lastFrame;
  let emphasizedEvent;
  let shownHistoryStop = 0;
  let timingTransition = [];

  function updateEmphasis(chapter) {
    const event = chapter === 'timing'
      ? timingHighlights.find((highlight) => elapsed < highlight.end)?.event
      : undefined;
    teaser.toggleAttribute('data-interval-pending', event !== undefined);
    if (event === emphasizedEvent) return;
    emphasizedEvent = event;
    for (const mark of conceptMarks) {
      mark.toggleAttribute('data-emphasis', mark.dataset.event === emphasizedEvent);
    }
  }

  function renderHistory(time) {
    const upcomingIndex = historyStops.findIndex((stop) => time < stop.arrive);
    const stopIndex = upcomingIndex === -1 ? historyStops.length - 1 : upcomingIndex - 1;
    const stop = historyStops[stopIndex];
    const upcoming = historyStops[stopIndex + 1];
    const skipping = upcoming !== undefined && time > stop.leave;
    const position = skipping
      ? stop.position + (upcoming.position - stop.position) * (time - stop.leave) / (upcoming.arrive - stop.leave)
      : stop.position;
    teaser.style.setProperty('--history-progress', `${position * 100}%`);
    teaser.toggleAttribute('data-skipping', skipping);
    const atQuery = stopIndex === historyStops.length - 1;
    if (shownHistoryStop === stopIndex) return;

    shownHistoryStop = stopIndex;
    teaser.toggleAttribute('data-at-query', atQuery);
    streamQuestion.hidden = !atQuery;
    frames.forEach((frame, index) => {
      const seen = index <= stopIndex;
      frame.toggleAttribute('data-seen', seen);
      frame.toggleAttribute('data-current', index === stopIndex);
      frame.setAttribute('aria-hidden', String(!seen));
    });
  }

  function renderEvidence(round, time) {
    const paths = evidencePaths[round];
    const signal = evidenceSignals[round];
    const isR1 = round === 0;
    const activeEvent = Math.floor(time / evidenceEventDuration);
    const eventTime = time % evidenceEventDuration;
    const complete = activeEvent >= paths.length;
    const linkArrived = eventTime >= evidenceLinkDuration;
    const signalMoving = !complete && eventTime > 0 && !linkArrived;
    signal.toggleAttribute('hidden', !signalMoving);
    if (signalMoving) {
      const path = paths[activeEvent];
      const distance = path.getTotalLength() * eventTime / evidenceLinkDuration;
      const point = path.getPointAtLength(distance);
      signal.setAttribute('cx', point.x);
      signal.setAttribute('cy', point.y);
      signal.dataset.event = path.dataset.event;
    }
    evidencePanels[round].toggleAttribute('data-revealing', !complete);
    if (isR1) {
      r1Answer.toggleAttribute('data-emphasis', !complete && linkArrived);
    }
    paths.forEach((path, index) => {
      const linkTime = time - index * evidenceEventDuration;
      const linkProgress = Math.min(Math.max(0, linkTime / evidenceLinkDuration), 1);
      const active = index === activeEvent;
      path.style.setProperty('--evidence-link-progress', linkProgress);
      path.toggleAttribute('data-inactive', linkProgress === 0 || (isR1 && !complete && !active));
      events[index].toggleAttribute('data-evidence-active', active);
      if (!isR1) {
        const option = r2GroundedOptions[index];
        option.toggleAttribute('data-revealed', linkProgress === 1);
        option.toggleAttribute('data-arrival', active && linkArrived && eventTime < evidenceLinkDuration + evidenceArrivalDuration);
      }
    });
  }

  function renderTwoTurn(time) {
    const historyProgress = Math.min(time / twoTurnHistoryDuration, 1);
    twoTurnDesign.style.setProperty('--protocol-progress', historyProgress);
    twoTurnDesign.toggleAttribute('data-query-reached', historyProgress === 1);

    twoTurnLinks.forEach((link, index) => {
      const linkProgress = Math.min(Math.max(0, (time - twoTurnLinkStarts[index]) / twoTurnLinkDuration), 1);
      link.style.setProperty('--protocol-link-progress', linkProgress);
      link.toggleAttribute('data-inactive', linkProgress === 0);
    });

    let focus = 'history';
    if (time >= durations[step]) focus = 'both';
    else if (time >= twoTurnR2At) focus = 'r2';
    else if (time >= twoTurnR1At) focus = 'r1';
    if (twoTurnDesign.dataset.focus !== focus) twoTurnDesign.dataset.focus = focus;
  }

  function clearTimingTransition() {
    timingTransition.forEach((animation) => animation.cancel());
    timingTransition = [];
    teaser.removeAttribute('data-timing-transition');
  }

  function startTimingTransition(previousBounds) {
    teaser.setAttribute('data-timing-transition', '');
    const nextBounds = eventShots.map((shot) => shot.getBoundingClientRect());
    const options = { duration: timingTransitionDuration, fill: 'both' };
    timingTransition = eventShots.map((shot, index) => {
      const from = previousBounds[index];
      const to = nextBounds[index];
      const translate = `translate(${from.left - to.left}px, ${from.top - to.top}px)`;
      const scale = `scale(${from.width / to.width}, ${from.height / to.height})`;
      const initialOpacity = index === eventShots.length - 1 ? 1 : 0.78;
      return shot.animate(
        [{ transform: `${translate} ${scale}`, opacity: initialOpacity }, { transform: 'none', opacity: 1 }],
        { ...options, easing: 'cubic-bezier(0.22, 0.68, 0.25, 1)' }
      );
    });
    for (const label of timingLabels) {
      timingTransition.push(label.animate(
        [{ opacity: 0 }, { opacity: 0, offset: 0.52 }, { opacity: 1 }],
        options
      ));
    }
    timingTransition.forEach((animation) => {
      animation.pause();
      animation.currentTime = 0;
    });
  }

  function renderProgress() {
    const chapter = teaser.dataset.step;
    const progress = Math.min(elapsed / durations[step], 1);
    teaser.style.setProperty('--chapter-progress', progress);
    if (chapter === 'history') renderHistory(elapsed);
    else teaser.style.setProperty('--history-progress', '100%');
    if (chapter === 'timing') {
      if (timingTransition.length && elapsed >= timingTransitionDuration) clearTimingTransition();
      for (const animation of timingTransition) animation.currentTime = elapsed;
      const intervalProgress = Math.min(Math.max(0, (elapsed - intervalStart) / intervalDuration), 1);
      teaser.style.setProperty('--interval-progress', intervalProgress);
    }
    if (chapter === 'two-turn') {
      renderTwoTurn(reduceMotion.matches ? durations[step] : elapsed);
    }
    if (chapter === 'r1' || chapter === 'r2') {
      renderEvidence(chapter === 'r1' ? 0 : 1, reduceMotion.matches ? durations[step] : elapsed);
    }
    updateEmphasis(chapter);
  }

  function showStep(index, { time = 0, animateTransition = false } = {}) {
    const chapter = chapters[index].dataset.chapter;
    const transitionFromHistory = animateTransition && inView && !reduceMotion.matches && typeof teaser.animate === 'function'
      && teaser.dataset.step === 'history' && chapter === 'timing' && shownHistoryStop === historyStops.length - 1;
    const previousBounds = transitionFromHistory ? historyShots.map((shot) => shot.getBoundingClientRect()) : null;
    clearTimingTransition();
    step = index;
    elapsed = time;
    teaser.dataset.step = chapter;
    previousButton.disabled = step === 0;
    nextButton.disabled = step === chapters.length - 1;
    chapters.forEach((button, position) => {
      button.setAttribute('aria-pressed', String(position === step));
      button.toggleAttribute('data-complete', position < step);
      for (const region of panels) region[position].setAttribute('aria-hidden', String(position !== step));
    });
    if (previousBounds) startTimingTransition(previousBounds);
    renderProgress();
  }

  function updatePlayback() {
    const label = playing ? 'Pause' : finished ? 'Replay' : 'Play';
    if (playButton.getAttribute('aria-label') !== label) {
      playButton.setAttribute('aria-label', label);
      playButton.title = label;
      for (const icon of playIcons) icon.toggleAttribute('hidden', icon.dataset.playIcon !== label);
    }
    const running = playing && inView && !document.hidden;
    teaser.toggleAttribute('data-playing', running);
    teaser.toggleAttribute('data-streaming', running && step === 0 && shownHistoryStop < historyStops.length - 1);
    if (running) {
      frameId ??= requestAnimationFrame(tick);
      return;
    }
    cancelAnimationFrame(frameId);
    frameId = undefined;
    lastFrame = undefined;
  }

  function updateVisibility() {
    const card = teaser.getBoundingClientRect();
    const viewportTop = siteHeader.getBoundingClientRect().bottom;
    const viewportBottom = document.documentElement.clientHeight;
    const visibleHeight = Math.min(card.bottom, viewportBottom) - Math.max(card.top, viewportTop);
    // If the card is taller than the usable viewport, wait until it fills that viewport.
    const fullHeight = Math.min(card.height, viewportBottom - viewportTop);
    const fullyInView = visibleHeight > 0 && visibleHeight >= fullHeight - 1;
    inView = visibleHeight > 0 && (fullyInView || visibleHeight >= card.height * 0.3);
    if (autoplayPending && fullyInView && !document.hidden) {
      autoplayPending = false;
      playing = true;
    }
    updatePlayback();
  }

  function scheduleVisibilityUpdate() {
    visibilityFrame ??= requestAnimationFrame(() => {
      visibilityFrame = undefined;
      updateVisibility();
    });
  }

  function tick(now) {
    frameId = undefined;
    elapsed += Math.min(now - (lastFrame ?? now), 100);
    lastFrame = now;
    const hasNextChapter = playSequence && step < durations.length - 1;
    const endTime = durations[step] + (hasNextChapter ? chapterHolds[step] : 0);
    if (elapsed >= endTime) {
      if (hasNextChapter) {
        showStep(step + 1, { animateTransition: true });
      } else {
        playing = false;
        finished = true;
        if (playSequence) hasFinishedSequence = true;
      }
    }
    renderProgress();
    updatePlayback();
  }

  playButton.addEventListener('click', () => {
    autoplayPending = false;
    if (!playing) {
      if (finished) showStep(playSequence ? 0 : step);
      else if (previewing) showStep(step);
      previewing = false;
      finished = false;
    }
    playing = !playing;
    if (step === 0) renderProgress();
    updatePlayback();
  });

  function selectStep(index) {
    autoplayPending = false;
    playSequence = !hasFinishedSequence;
    previewing = reduceMotion.matches;
    playing = !previewing;
    finished = false;
    lastFrame = undefined;
    showStep(index, { time: previewing ? durations[index] : 0 });
    updateVisibility();
  }

  chapters.forEach((chapter, index) => chapter.addEventListener('click', () => selectStep(index)));
  previousButton.addEventListener('click', () => selectStep(step - 1));
  nextButton.addEventListener('click', () => selectStep(step + 1));

  window.addEventListener('scroll', scheduleVisibilityUpdate, { passive: true });
  window.addEventListener('resize', scheduleVisibilityUpdate);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(scheduleVisibilityUpdate);
    observer.observe(siteHeader);
    observer.observe(teaser);
  }
  document.addEventListener('visibilitychange', updateVisibility);

  showStep(step, { time: reduceMotion.matches ? durations[step] : 0 });
  controls.hidden = false;
  updateVisibility();
})();


/* ==========================================
   CEFR LISTENING PLAYER
   Natural English Listening Engine
========================================== */

"use strict";


// ==========================================
// 1. HTML ELEMENTS
// ==========================================

const listeningText = document.getElementById("listeningText");

const partSelect = document.getElementById("partSelect");

const repeatCount = document.getElementById("repeatCount");

const speechSpeed = document.getElementById("speechSpeed");

const repeatPause = document.getElementById("repeatPause");

const voiceSelect = document.getElementById("voiceSelect");

const playButton = document.getElementById("playButton");

const pauseButton = document.getElementById("pauseButton");

const stopButton = document.getElementById("stopButton");

const progressBar = document.getElementById("progressBar");

const wordCount = document.getElementById("wordCount");

const characterCount = document.getElementById("characterCount");

const statusIndicator = document.getElementById("statusIndicator");

const playbackStatus = document.getElementById("playbackStatus");

const currentStatus = document.getElementById("currentStatus");

const repeatStatus = document.getElementById("repeatStatus");

const audioVisualizer = document.getElementById("audioVisualizer");


// ==========================================
// 2. SPEECH ENGINE
// ==========================================

const speechEngine = window.speechSynthesis;

let availableVoices = [];

let playbackSteps = [];

let currentStepIndex = 0;

let currentCycle = 1;

let totalCycles = 1;

let isPlaying = false;

let isPaused = false;

let isWaiting = false;

let timerId = null;

let timerStartedAt = 0;

let remainingDelay = 0;

let runId = 0;


// ==========================================
// 3. VOICE MANAGEMENT
// ==========================================

function loadVoices() {

    availableVoices = speechEngine.getVoices();

    const englishVoices = availableVoices.filter(voice =>
        voice.lang.toLowerCase().startsWith("en")
    );

    const previousValue = voiceSelect.value;

    voiceSelect.innerHTML = "";

    const automaticOption = document.createElement("option");

    automaticOption.value = "default";

    automaticOption.textContent = "Automatic English voice";

    voiceSelect.appendChild(automaticOption);


    // Prefer natural sounding British English voices when available.
    const getPriority = voice => {
        const details = `${voice.name} ${voice.voiceURI}`.toLowerCase();
        let score = voice.lang.toLowerCase() === "en-gb" ? 0 :
            voice.lang.toLowerCase() === "en-us" ? 20 : 40;

        if (/natural|neural|online|premium/.test(details)) score -= 15;
        if (/female|woman|sonia|libby|jenny/.test(details)) score -= 3;
        if (/robot|novelty/.test(details)) score += 30;
        return score;
    };

    englishVoices.sort((a, b) => getPriority(a) - getPriority(b));


    englishVoices.forEach(voice => {

        const option = document.createElement("option");

        option.value = voice.voiceURI;

        option.textContent = `${voice.name} (${voice.lang})`;

        voiceSelect.appendChild(option);

    });


    if (
        previousValue &&
        [...voiceSelect.options].some(option =>
            option.value === previousValue
        )
    ) {

        voiceSelect.value = previousValue;

    }

}


if ("speechSynthesis" in window) {

    loadVoices();

    speechEngine.addEventListener("voiceschanged", loadVoices);

}


// ==========================================
// 4. SELECT ENGLISH VOICE
// ==========================================

function getSelectedVoice() {

    const selected = voiceSelect.value;

    if (selected !== "default") {

        return availableVoices.find(voice =>
            voice.voiceURI === selected
        ) || null;

    }


    // Prefer British English for CEFR practice.

    const englishVoices = availableVoices.filter(voice =>
        voice.lang.toLowerCase().startsWith("en")
    );
    const getPriority = voice => {
        const details = `${voice.name} ${voice.voiceURI}`.toLowerCase();
        let score = voice.lang.toLowerCase() === "en-gb" ? 0 :
            voice.lang.toLowerCase() === "en-us" ? 20 : 40;
        if (/natural|neural|online|premium/.test(details)) score -= 15;
        if (/female|woman|sonia|libby|jenny/.test(details)) score -= 3;
        if (/robot|novelty/.test(details)) score += 30;
        return score;
    };
    englishVoices.sort((a, b) => getPriority(a) - getPriority(b));
    return englishVoices[0] || null;

}


// ==========================================
// 5. TEXT COUNTER
// ==========================================

function updateTextCounter() {

    const text = listeningText.value.trim();

    const words = text
        ? text.split(/\s+/).filter(Boolean).length
        : 0;

    const characters = listeningText.value.length;

    wordCount.textContent = `${words} words`;

    characterCount.textContent = `${characters} characters`;

}

listeningText.addEventListener("input", updateTextCounter);


// ==========================================
// 6. PARSE LISTENING SCRIPT
// ==========================================

function parseListeningScript(text) {

    const steps = [];

    let lastSpeech = null;

    const markerRegex = /\[PAUSE:\s*(\d+)\]|\[REPEAT\]/gi;

    let previousPosition = 0;

    function addTextBlocks(content) {

        const blocks = content
            .split(/\n\s*\n/)
            .map(block => block.trim())
            .filter(Boolean);

        blocks.forEach(block => {

            const cleanText = block.replace(/\s+/g, " ").trim();

            if (!cleanText) return;

            const step = {
                type: "speech",
                text: cleanText
            };

            steps.push(step);

            lastSpeech = step;

        });

    }


    for (const match of text.matchAll(markerRegex)) {

        const beforeMarker = text.slice(
            previousPosition,
            match.index
        );

        addTextBlocks(beforeMarker);


        if (match[1] !== undefined) {

            const seconds = Number(match[1]);

            if (Number.isFinite(seconds) && seconds > 0) {

                steps.push({
                    type: "pause",
                    duration: Math.min(seconds, 600)
                });

            }

        } else {

            // Repeat the previous spoken section once.

            if (lastSpeech) {

                steps.push({
                    type: "speech",
                    text: lastSpeech.text
                });

            }

        }


        previousPosition = match.index + match[0].length;

    }


    // Add remaining text.

    addTextBlocks(text.slice(previousPosition));

    return steps;

}


// ==========================================
// 7. UPDATE PLAYER INTERFACE
// ==========================================

function updatePlayerUI() {

    playButton.disabled = isPlaying && !isPaused;

    pauseButton.disabled = !isPlaying;

    stopButton.disabled = !isPlaying;

    pauseButton.textContent = isPaused
        ? "▶ RESUME"
        : "⏸ PAUSE";

    updateSettingsAvailability();


    if (isPaused) {

        statusIndicator.textContent = "PAUSED";

        playbackStatus.textContent = "Listening paused";

        audioVisualizer.classList.remove("playing");

    } else if (isPlaying) {

        statusIndicator.textContent = "PLAYING";

        audioVisualizer.classList.add("playing");

    } else {

        audioVisualizer.classList.remove("playing");

    }

}


// ==========================================
// 8. PROGRESS MANAGEMENT
// ==========================================

function updateProgress() {

    if (!playbackSteps.length) return;

    const totalSteps = playbackSteps.length * totalCycles;

    const completedSteps =
        (currentCycle - 1) * playbackSteps.length +
        currentStepIndex;

    const percentage = Math.min(
        100,
        (completedSteps / totalSteps) * 100
    );

    progressBar.style.width = `${percentage}%`;

    repeatStatus.textContent =
        `Repetition: ${currentCycle}/${totalCycles}`;

    currentStatus.textContent =
        `Section ${Math.min(currentStepIndex + 1, playbackSteps.length)} / ${playbackSteps.length}`;

}


// ==========================================
// 9. SPEAK TEXT
// ==========================================

function speakText(text) {

    return new Promise(resolve => {

        const currentRun = runId;

        const utterance = new SpeechSynthesisUtterance(text);

        const selectedVoice = getSelectedVoice();

        if (selectedVoice) {

            utterance.voice = selectedVoice;

            utterance.lang = selectedVoice.lang;

        } else {

            utterance.lang = "en-GB";

        }


        utterance.rate = Number(speechSpeed.value);

        utterance.pitch = 1.04;

        utterance.volume = 1;


        utterance.onend = () => {

            if (currentRun !== runId) return;

            resolve(true);

        };


        utterance.onerror = event => {

            if (currentRun !== runId) return;

            if (
                event.error === "canceled" ||
                event.error === "interrupted"
            ) return;

            console.error("Speech error:", event.error);

            resolve(false);

        };


        speechEngine.speak(utterance);

    });

}


// ==========================================
// 10. WAIT / PAUSE TIMER
// ==========================================

function waitSeconds(seconds) {

    return new Promise(resolve => {

        const currentRun = runId;

        remainingDelay = seconds * 1000;

        function startTimer() {

            if (currentRun !== runId) return;

            if (isPaused) return;

            isWaiting = true;

            timerStartedAt = Date.now();

            timerId = setTimeout(() => {

                timerId = null;

                isWaiting = false;

                remainingDelay = 0;

                resolve(true);

            }, remainingDelay);

        }


        startTimer();

    });

}


// ==========================================
// 11. PLAYBACK ENGINE
// ==========================================

async function playNextStep() {

    if (!isPlaying || isPaused) return;


    // Finish current cycle.

    if (currentStepIndex >= playbackSteps.length) {

        if (currentCycle < totalCycles) {

            currentCycle++;

            currentStepIndex = 0;

            updateProgress();

            playbackStatus.textContent =
                "Preparing next repetition...";


            const pauseTime = Number(repeatPause.value);

            await waitSeconds(pauseTime);

            if (!isPlaying || isPaused) return;

            playNextStep();

            return;

        }


        finishPlayback();

        return;

    }


    const step = playbackSteps[currentStepIndex];

    updateProgress();


    if (step.type === "pause") {

        playbackStatus.textContent =
            `Silence: ${step.duration} seconds`;

        await waitSeconds(step.duration);

        if (!isPlaying || isPaused) return;

        currentStepIndex++;

        playNextStep();

        return;

    }


    if (step.type === "speech") {

        playbackStatus.textContent = "Speaking English...";

        const successful = await speakText(step.text);

        if (!isPlaying || isPaused) return;

        if (!successful) {

            stopPlayback();

            statusIndicator.textContent = "ERROR";

            playbackStatus.textContent = "Speech playback error";

            return;

        }

        currentStepIndex++;

        playNextStep();

    }

}


// ==========================================
// 12. START LISTENING
// ==========================================

function startPlayback() {

    if (!("speechSynthesis" in window)) {

        alert(
            "Your browser does not support Speech Synthesis. Please use Chrome or Edge."
        );

        return;

    }


    const text = listeningText.value.trim();

    if (!text) {

        alert("Please enter your English listening script first.");

        listeningText.focus();

        return;

    }


    speechEngine.cancel();

    clearTimeout(timerId);

    runId++;

    isPlaying = true;

    isPaused = false;

    isWaiting = false;

    remainingDelay = 0;

    currentStepIndex = 0;

    currentCycle = 1;


    playbackSteps = parseListeningScript(text);


    if (playbackSteps.length === 0) {

        stopPlayback();

        alert("No readable text found.");

        return;

    }


    totalCycles = Number(repeatCount.value);


    progressBar.style.width = "0%";

    playbackStatus.textContent = "Starting listening...";

    updatePlayerUI();

    updateProgress();


    playNextStep();

}


// ==========================================
// 13. PAUSE LISTENING
// ==========================================

function pausePlayback() {

    if (!isPlaying || isPaused) return;


    isPaused = true;


    if (isWaiting && timerId !== null) {

        clearTimeout(timerId);

        timerId = null;

        remainingDelay = Math.max(
            0,
            remainingDelay - (Date.now() - timerStartedAt)
        );

    } else {

        speechEngine.pause();

    }


    updatePlayerUI();

}


// ==========================================
// 14. RESUME LISTENING
// ==========================================

function resumePlayback() {

    if (!isPlaying || !isPaused) return;


    isPaused = false;


    if (isWaiting) {

        const currentRun = runId;

        timerStartedAt = Date.now();

        timerId = setTimeout(() => {

            if (currentRun !== runId) return;

            timerId = null;

            isWaiting = false;

            remainingDelay = 0;

            playNextStep();

        }, remainingDelay);

    } else {

        speechEngine.resume();

    }


    updatePlayerUI();

}


// ==========================================
// 15. STOP LISTENING
// ==========================================

function stopPlayback() {

    runId++;

    speechEngine.cancel();

    clearTimeout(timerId);

    timerId = null;

    isPlaying = false;

    isPaused = false;

    isWaiting = false;

    remainingDelay = 0;

    currentStepIndex = 0;

    currentCycle = 1;


    progressBar.style.width = "0%";

    statusIndicator.textContent = "READY";

    playbackStatus.textContent = "Playback stopped";

    currentStatus.textContent = "Ready";

    repeatStatus.textContent =
        `Repetition: 0/${repeatCount.value}`;

    updatePlayerUI();

}


// ==========================================
// 16. FINISH LISTENING
// ==========================================

function finishPlayback() {

    isPlaying = false;

    isPaused = false;

    isWaiting = false;

    speechEngine.cancel();

    progressBar.style.width = "100%";

    statusIndicator.textContent = "FINISHED";

    playbackStatus.textContent =
        "Listening completed successfully!";

    currentStatus.textContent = "Completed";

    repeatStatus.textContent =
        `Repetition: ${totalCycles}/${totalCycles}`;

    updatePlayerUI();

}


// ==========================================
// 17. BUTTON EVENTS
// ==========================================

playButton.addEventListener("click", () => {

    if (isPaused) {

        resumePlayback();

    } else if (!isPlaying) {

        startPlayback();

    }

});


pauseButton.addEventListener("click", () => {

    if (isPaused) {

        resumePlayback();

    } else {

        pausePlayback();

    }

});


stopButton.addEventListener("click", stopPlayback);


// ==========================================
// 18. PREVENT SETTINGS CHANGES DURING PLAYBACK
// ==========================================

const playbackSettings = [
    partSelect,
    repeatCount,
    speechSpeed,
    repeatPause,
    voiceSelect,
    listeningText
];


function updateSettingsAvailability() {

    playbackSettings.forEach(element => {

        element.disabled = isPlaying;

    });

}


// ==========================================
// 19. OBSERVE PLAYER STATE
// ==========================================

// ==========================================
// 20. INITIALIZE
// ==========================================

updateTextCounter();

updatePlayerUI();

repeatStatus.textContent = "Repetition: 0/2";

console.log("CEFR Listening Player initialized.");


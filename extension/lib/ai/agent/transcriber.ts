import { generateText } from "ai";
import { baseModel } from "../model";

async function preprocessAudioBlob(audioBlob: Blob): Promise<Float32Array> {
  // 1. Create an AudioContext
  const audioContext = new AudioContext({
    sampleRate: 16000, // Enforce 16kHz sampling rate
  });

  // 2. Convert blob to ArrayBuffer
  const arrayBuffer = await audioBlob.arrayBuffer();

  // 3. Decode the audio data
  const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

  // 4. Extract mono channel data (Float32Array)
  let rawAudioData = audioBuffer.getChannelData(0);

  return rawAudioData;
}

function toBase64(samples: Float32Array): string {
  const bytes = new Uint8Array(
    samples.buffer,
    samples.byteOffset,
    samples.byteLength,
  );
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
export async function transcribeAudio(audioBlob: Blob): Promise<string> {
  // 1. Convert the audio blob into a base64 string for the AI SDK data contract

  const rawAudioData = await preprocessAudioBlob(audioBlob);
  const base64Audio = toBase64(rawAudioData);

  // 2. Invoke the local ONNX model using the AI SDK
  const { text } = await generateText({
    model: baseModel,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "file",
            data: base64Audio,
            mediaType: "audio/wav",
          },
          {
            type: "text",
            text: "Transcribe this audio recording accurately.",
          },
        ],
      },
    ],
  });

  console.log("Transcription:", text);
  return text;
}

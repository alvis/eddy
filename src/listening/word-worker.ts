/* v8 ignore file -- runs in a thread of its own, tested through the word model */
import { parentPort, workerData } from 'node:worker_threads';

import { InferenceSession, Tensor } from 'onnxruntime-node';

/** sound to listen to */
interface Job {
  id: number;
  samples: Float32Array;
}

// the model blocks its thread while it listens, which the window would notice
const session = InferenceSession.create((workerData as { path: string }).path);

const listen = async ({ id, samples }: Job): Promise<void> => {
  try {
    const { logits } = await (
      await session
    ).run({
      input_values: new Tensor('float32', samples, [1, samples.length]),
    });
    const scores = logits!.data as Float32Array;

    parentPort!.postMessage({ id, scores, moments: logits!.dims[1] });
  } catch (error) {
    parentPort!.postMessage({ id, reason: (error as Error).message });
  }
};

parentPort!.on('message', (job: Job) => {
  void listen(job);
});

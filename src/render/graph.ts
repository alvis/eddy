/** collects the inputs and filters of one ffmpeg run */
export class FilterGraph {
  readonly #inputs: string[][] = [];
  readonly #filters: string[] = [];
  #labels = 0;

  /**
   * lists the arguments for everything collected
   * @returns input and filter arguments in the order ffmpeg reads them
   */
  public toArgs(): string[] {
    return [
      ...this.#inputs.flat(),
      '-filter_complex',
      this.#filters.join(';\n'),
    ];
  }

  /**
   * adds a file to read
   * @param path file to read
   * @param options ffmpeg options for this file, such as where to begin
   * @returns number of the input
   */
  public addInput(path: string, options: string[]): number {
    this.#inputs.push([...options, '-i', path]);

    return this.#inputs.length - 1;
  }

  /**
   * adds a chain of filters
   * @param inputs streams the chain reads
   * @param filters filters in order
   * @returns label of the stream it produces
   */
  public addChain(inputs: string[], filters: string[]): string {
    return this.addSplit(inputs, filters, 1)[0]!;
  }

  /**
   * adds a chain of filters with several results
   * @param inputs streams the chain reads
   * @param filters filters in order
   * @param count number of streams it produces
   * @returns label of each stream
   */
  public addSplit(
    inputs: string[],
    filters: string[],
    count: number,
  ): string[] {
    const outputs = Array.from({ length: count }, () => `s${this.#labels++}`);
    const wrap = (labels: string[]): string =>
      labels.map((label) => `[${label}]`).join('');

    this.#filters.push(`${wrap(inputs)}${filters.join(',')}${wrap(outputs)}`);

    return outputs;
  }
}

/** Metro turns a .wasm import into its address. */
declare module '*.wasm' {
  const address: string;
  export default address;
}

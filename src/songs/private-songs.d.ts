declare module "virtual:private-songs" {
  /** What is in songs/private on the local site. Always empty in a build. */
  const songs: import("./types").Song[];
  export default songs;
}

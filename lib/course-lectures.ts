type Recording = string | readonly string[];

export const courseLectures: Record<string, { duration: number; video: Recording; audio: Recording }> = {
  "bf-201": {
    duration: 982,
    video: ["bf-201-guided-mp4-b8c665d051-part1.bin", "bf-201-guided-mp4-b8c665d051-part2.bin"],
    audio: "bf-201-guided-mp3-ab94dc1f70.bin",
  },
  "bf-202": {
    duration: 1194,
    video: ["bf-202-guided-mp4-2e3537f196-part1.bin", "bf-202-guided-mp4-2e3537f196-part2.bin"],
    audio: ["bf-202-guided-mp3-83cb774ece-part1.bin", "bf-202-guided-mp3-83cb774ece-part2.bin"],
  },
  "bf-203": {
    duration: 1241,
    video: ["bf-203-guided-mp4-4411a27c10-part1.bin", "bf-203-guided-mp4-4411a27c10-part2.bin"],
    audio: ["bf-203-guided-mp3-4e91e5b970-part1.bin", "bf-203-guided-mp3-4e91e5b970-part2.bin"],
  },
  "bf-204": {
    duration: 1288.5,
    video: ["bf-204-guided-mp4-050a470ff9-part1.bin", "bf-204-guided-mp4-050a470ff9-part2.bin"],
    audio: ["bf-204-guided-mp3-d993614756-part1.bin", "bf-204-guided-mp3-d993614756-part2.bin"],
  },
  "bf-205": {
    duration: 1374,
    video: ["bf-205-guided-mp4-b20fdbdb0e-part1.bin", "bf-205-guided-mp4-b20fdbdb0e-part2.bin"],
    audio: ["bf-205-guided-mp3-ac8ff0cf27-part1.bin", "bf-205-guided-mp3-ac8ff0cf27-part2.bin"],
  },
  "bf-206": {
    duration: 1219,
    video: ["bf-206-guided-mp4-12228af2ba-part1.bin", "bf-206-guided-mp4-12228af2ba-part2.bin"],
    audio: ["bf-206-guided-mp3-1720f16fd4-part1.bin", "bf-206-guided-mp3-1720f16fd4-part2.bin"],
  },
};

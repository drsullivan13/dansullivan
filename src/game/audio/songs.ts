/**
 * Tunes are written as scale degrees, one character per step: 1-7 is the first
 * octave, 8-e the second, "." holds and "-" rests. Chords are degrees too, one per bar.
 */
export interface Song {
  bpm: number; root: number; scale: number[]; steps: 16 | 12;
  chords: number[]; lead: string[]; bass: string; arp: string; kick: string; snare: string; hat: string;
  duty: number; leadGain?: number;
}
const MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], PHRYG = [0, 1, 3, 5, 7, 8, 10], HARM = [0, 2, 3, 5, 7, 8, 11];

export const SONGS: Record<string, Song> = {
  title: {
    bpm: 112, root: 57, scale: MINOR, steps: 16, chords: [1, 6, 3, 7, 1, 6, 4, 5], duty: 0.25,
    lead: ["5...8...7.5.7...", "8.....a.8...5...", "7...a...9.7.9...", "b.....a.9.7.....", "5...8...7.5.7...", "8.....a.c...a...", "b...a...8...6...", "7.......9......."],
    bass: "1-1-8-1-1-1-8-5-", arp: "1358535813585358", kick: "x-------x-x-----", snare: "----x-------x---", hat: "--x---x---x---x-",
  },
  s1: {
    bpm: 122, root: 50, scale: DORIAN, steps: 16, chords: [1, 1, 4, 4, 6, 7, 1, 1], duty: 0.5,
    lead: ["8--8..a-9.8-5...", "--5-7.8.9...8-7-", "b--b..a-9.8-b...", "--9-a.9.8...6---", "a...9.8.a...c...", "b...a.9.7...9...", "8......-5-7-8-a-", "9.8.7.5.8......."],
    bass: "1--1--1-8--8-1-5", arp: "1-5-8-5-1-5-8-9-", kick: "x---x---x---x---", snare: "----x-------x--x", hat: "--x---x---x---xx",
  },
  s2: {
    bpm: 132, root: 52, scale: HARM, steps: 16, chords: [1, 1, 6, 6, 4, 4, 5, 5], duty: 0.125,
    lead: ["8-a-c-a-8-a-c-e-", "d...c...a...8...", "a-c-e-c-a-c-d-c-", "c...a...6...a...", "b-9-b-d-b-9-b-a-", "9...b...8...6...", "7-9-b-9-7-9-b-d-", "c.......b......."],
    bass: "1-11-11-1-11-1-5", arp: "1583158315831583", kick: "x--x--x-x--x--x-", snare: "----x-------x---", hat: "x-x-x-x-x-x-x-xx",
  },
  s3: {
    bpm: 138, root: 48, scale: MINOR, steps: 16, chords: [1, 7, 6, 5, 1, 7, 4, 5], duty: 0.25,
    lead: ["8.8-8-9-a...8-5-", "7.7-7-8-9...7-4-", "6.6-8-a-c...a-8-", "9...b...9.8.7...", "c.c-c-b-a...8-a-", "b.b-b-a-9...7-9-", "8...a...b...d...", "c...b...9......."],
    bass: "1-8-1-8-1-8-1-8-", arp: "8-5-3-5-8-5-3-5-", kick: "x---x---x---x-x-", snare: "----x--x----x---", hat: "x-xxx-xxx-xxx-xx",
  },
  // A tarantella, because of course the kitchen gets one
  s4: {
    bpm: 168, root: 57, scale: HARM, steps: 12, chords: [1, 1, 5, 5, 4, 1, 5, 1], duty: 0.25,
    lead: ["8-88-9a-9a-b", "c-ba-98.....", "9-99-ab-ab-c", "b-a9-87.....", "d-dd-cb-ba-b", "c-cc-ba-a9-a", "b-ba-98-87-9", "8..5..8....."],
    bass: "1--5--1--5--", arp: "-35-35-35-35", kick: "x-----x-----", snare: "---x-----x-x", hat: "x-xx-xx-xx-x",
  },
  s5: {
    bpm: 146, root: 54, scale: MINOR, steps: 16, chords: [1, 1, 6, 7, 1, 3, 6, 5], duty: 0.25,
    lead: ["8...-.8.c...b...", "a.b.a.9.8.......", "a...-.a.c...d...", "e.d.c.b.9.......", "c...8...e...d...", "c.b.a.9.c.......", "d...c...a...8...", "9...a...b...9..."],
    bass: "1111811118118151", arp: "1358a8531358a853", kick: "x---x---x---x---", snare: "----x-------x-xx", hat: "x-x-x-x-x-x-x-x-",
  },
  boss: {
    bpm: 154, root: 52, scale: PHRYG, steps: 16, chords: [1, 1, 2, 2, 1, 1, 7, 2], duty: 0.125,
    lead: ["8-8-9-8-c-8-9-8-", "8-8-9-8-b.a.9.8.", "9-9-a-9-d-9-a-9-", "9-9-a-9-c.b.a.9.", "f...e...c...a...", "c...b...a...9...", "b.a.9.7.b.a.9.7.", "9.......d......."],
    bass: "1-1181-11-1181-5", arp: "1212828215158585", kick: "x-x-x---x-x-x---", snare: "----x-------x-x-", hat: "xxx-xxx-xxx-xxx-",
  },
};

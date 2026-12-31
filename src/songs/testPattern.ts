/**
 * An original four-bar exercise (not a song). It touches all six strings.
 *
 * alphaTex reminders:
 * - `4.5` is fret 4 on the A string: the text counts strings from high e = 1.
 * - `lf` counts the thumb as 1, so index = 2, middle = 3, ring = 4, pinky = 5.
 */
export const testPattern = String.raw`
\title "Test pattern"
\tempo 80
\track "Lead"
\instrument electricguitarclean
\ks D
\ts 4 4
\section "Low strings"
3.6{lf 3}.4 5.6{lf 5}.4 2.5{lf 2}.4 4.5{lf 4}.4 |
5.5{lf 5}.4 2.4{lf 2}.4 4.4{lf 4}.2 |
\section "High strings"
2.3{lf 2}.8 4.3{lf 4}.8 2.2{lf 2}.8 3.2{lf 3}.8 5.2{lf 5}.8 2.1{lf 2}.8 3.1{lf 3}.8 5.1{lf 5}.8 |
3.2{lf 3}.4 r.4 0.4.2 |
`;

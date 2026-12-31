/**
 * Skillora sticker art, ported from the Skillora Developer Kit (components/art.js).
 * Every function returns SVG markup built only from the constants in this file.
 * Never pass user text in: the result is rendered with dangerouslySetInnerHTML.
 */
/** 0 pencil "Chì", 1 owl "Ú", 2 light bulb "Lóe". */
export type MascotKind = 0 | 1 | 2
/** 0 happy, 1 surprised, 2 thinking, 3 sad, 4 celebrating, 5 sleeping. */
export type Mood = 0 | 1 | 2 | 3 | 4 | 5
export type DoodleKind = 'star' | 'heart' | 'spark' | 'spiral' | 'ray' | 'loop' | 'under' | 'zig' | 'shine' | 'moon'
export type BadgeKind = 'shield' | 'key' | 'mail' | 'phone' | 'wifi' | 'flame' | 'sun' | 'cup' | 'pencil' | 'plane'

export const I = '#1E1B2E'
export const Y = '#FFD23F'
export const R = '#FF6B6B'
export const M = '#3DDC97'
export const B = '#4D9DE0'
export const L = '#B79CED'
export const C = '#FFF8EC'
export const W = '#ffffff'
const P = '#ff91a4'
const S = '#e2e0e8'
export const path = (d: string, f = 'none', w = 4, s: string = I, attr = '') =>
  '<path d="' + d + '" fill="' + f + '" stroke="' + s + '" stroke-width="' + w + '" ' + attr + '/>'
export const oval = (x: number, y: number, rx: number, ry: number, f: string = I, w = 0, s: string = I, attr = '') =>
  '<ellipse cx="' +
  x +
  '" cy="' +
  y +
  '" rx="' +
  rx +
  '" ry="' +
  ry +
  '" fill="' +
  f +
  '" stroke="' +
  s +
  '" stroke-width="' +
  w +
  '" ' +
  attr +
  '/>'
export const group = (body: string, t = '', cl = '') => '<g class="' + cl + '" transform="' + t + '">' + body + '</g>'
export const svg = (body: string, v = '0 0 100 100', cl = '') =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
  v +
  '" class="' +
  cl +
  '" fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
  body +
  '</svg>'
export const star = (x: number, y: number, n = 1, c: string = Y, r = 0) =>
  group(
    path(
      'M0 -21 Q2 -23 4 -18L8 -8L21 -6 Q24 -5 21 -2L12 7L14 20 Q14 23 10 21L0 15L-12 21 Q-15 22 -14 18L-12 6L-22 -3 Q-24 -6 -20 -7L-8 -9Z',
      c,
      3.6,
    ),
    'translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + n + ')',
  )
export const spark = (x: number, y: number, n = 1, c: string = Y, r = 0) =>
  group(
    path(
      'M0 -22 Q2 -6 16 -2 Q20 0 16 2 Q4 5 1 21 Q0 24 -2 20 Q-5 5 -16 2 Q-21 0 -16 -2 Q-5 -6 -2 -20Z',
      c,
      3.6,
    ),
    'translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + n + ')',
  )
export const love = (x: number, y: number, n = 1, c: string = R, r = 0) =>
  group(
    path('M0 -9C-10 -31 -33 -15 -20 3Q-14 11 0 21Q17 10 22 0C30 -19 7 -27 0 -9Z', c, 4),
    'translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + n + ')',
  )
export const spiral = path('M5 69C15 38 55 11 71 33C91 62 45 84 33 61C19 35 60 3 94 20', 'none', 5)
export function dood(k: DoodleKind, c: string = Y) {
  const a: Record<DoodleKind, string> = {
    star: star(50, 50, 1.9, c, -12),
    heart: love(50, 50, 1.8, c, -12),
    spark: spark(50, 50, 1.9, c, 10),
    spiral,
    ray: path('M19 56L9 28 M40 50L49 8 M61 66L88 42', 'none', 10, c),
    loop: path('M8 69Q30 84 46 54C57 31 37 29 34 46C29 80 74 68 85 16M61 27L86 14L92 42', 'none', 5),
    under: path('M5 46 Q44 33 94 48 Q60 46 30 61', 'none', 8, c),
    zig: path('M8 37l23 24 12-33 23 32 19-29', 'none', 7, c),
    shine: spark(41, 45, 1.5, c) + spark(77, 76, 0.68, W),
    moon: path('M65 11C8 -5 -15 85 51 91Q81 90 90 61C48 75 27 34 65 11Z', c, 6) + spark(78, 25, 0.9, c),
  }
  return svg(a[k])
}
function glove(open = false, flip = false) {
  return group(
    open
      ? path(
          'M-15 8 Q-25 5 -26 -7 Q-26 -15 -19 -12L-12 -7 Q-21 -26 -13 -27 Q-9 -28 -4 -16 L-4 -26 Q-3 -34 3 -32 Q8 -31 7 -18 Q15 -32 20 -25 Q23 -22 15 -10 Q26 -16 28 -9 Q30 -4 16 4 Q12 17 -2 17 Q-10 17 -15 8Z',
          W,
          4,
        ) + path('M-11 -7 Q0 -8 1 1', 'none', 3)
      : path(
          'M-15 7 Q-23 -5 -15 -10 Q-12 -17 -5 -15 Q-1 -19 5 -15 Q14 -15 14 -7 Q22 -4 16 6 Q10 17 -3 16 Q-10 16 -15 7Z',
          W,
          4,
        ) + path('M13 -7 Q4 -7 7 1 M-6 -15L-4 -12', 'none', 3),
    flip ? 'scale(-1 1)' : '',
  )
}
function face(k: MascotKind, m: Mood) {
  const owl = k === 1,
    bulb = k === 2,
    oh = m === 1,
    think = m === 2,
    sad = m === 3,
    yay = m === 4,
    sleep = m === 5
  const dx = owl ? 31 : bulb ? 24 : 21,
    y = owl ? 111 : bulb ? 110 : 115,
    rx = owl ? 17 : bulb ? 19 : 18,
    ry = owl ? 21 : 22
  let eyes = '',
    extras = '',
    mouth = ''
  for (const d of [-1, 1]) {
    const x = d * dx,
      ty = think ? (d === 1 ? -4 : 1) : sad ? 3 : 0
    const pupil = group(
      oval(0, 0, 10.1, 13.5) + oval(2, -5, 3.5, 4, W) + oval(-3, 5, 1.9, 1.9, W),
      '',
      'pupil',
    )
    let eye =
      oval(0, 0, rx, ry, W, 3.8) +
      group(
        pupil,
        'translate(' +
          (think ? 4 : oh ? 0 : owl ? -d * 2 : 3) +
          ' ' +
          (think ? -8 : sad ? 6 : oh ? -1 : 1) +
          ')',
      )
    if (yay || sleep) eye = path(yay ? 'M-13 5Q-2 -20 13 4' : 'M-14 0Q-4 17 13 1', 'none', 6)
    eyes += group(eye, 'translate(' + x + ' ' + ty + ')', 'eyelid')
    if (sad || think || oh)
      extras += group(
        path(
          sad
            ? 'M-13 1Q-4 4 6 -6'
            : think
              ? d < 0
                ? 'M-11 -3Q-6 3 7 2'
                : 'M-10 0Q0 -7 8 -4'
              : 'M-8 1Q0 -5 9 -1',
          'none',
          3.8,
        ),
        'translate(' + x + ' ' + (ty - 30) + ') scale(' + -d + ' 1)',
      )
    extras +=
      oval(d * (dx + (owl ? 16 : 11)), 22, 10, 5.5, P) +
      path('M' + (d * (dx + (owl ? 16 : 11)) - 3) + ' 21l-1 3 m7 -3l-1 3', 'none', 1.6, '#e74e62')
  }
  if (owl)
    extras +=
      oval(-32, 0, 29, 31, 'none', 5.5) +
      oval(32, 0, 29, 31, 'none', 5.5) +
      path('M-4 -2Q0 -6 4 -2M-62 -7L-77 -12M62 -7L77 -12', 'none', 5)
  if (owl)
    mouth =
      path(oh || yay ? 'M-10 21Q0 4 10 21Q3 57 -7 35Z' : 'M-10 21Q-1 4 10 21Q1 40 -10 21Z', Y, 3.6) +
      path('M-9 22Q0 26 9 22', 'none', 2.5)
  else if (oh || sleep) mouth = oval(0, 31, sleep ? 5 : 8, sleep ? 5 : 12)
  else if (sad || think) mouth = path(sad ? 'M-10 35Q-1 22 10 35' : 'M-6 28 Q0 30 7 26', 'none', 5)
  else
    mouth =
      path(
        yay ? 'M-19 20 Q-3 23 18 18 C18 57 -17 58 -19 20Z' : 'M-14 21 Q1 24 14 20 C14 50 -12 51 -14 21Z',
        I,
        3.6,
      ) + path(yay ? 'M-12 36Q-4 28 12 33 Q4 53 -12 36Z' : 'M-9 32Q-1 28 9 31 Q2 46 -9 32Z', R, 0)
  if (sad) extras += path('M-40 16Q-56 32 -42 36 Q-31 34 -40 16Z', B, 2.6)
  return group(extras + group(eyes, '', 'eyes') + mouth, 'translate(130 ' + y + ')')
}
export function mascot(k: MascotKind = 0, m: Mood = 0, cl = '') {
  const happy = m === 0,
    oh = m === 1,
    think = m === 2,
    sad = m === 3,
    yay = m === 4,
    sleep = m === 5,
    down = sleep || sad,
    owl = k === 1
  let legs = '',
    arms = '',
    front = '',
    core = '',
    bits = '',
    top = ''
  if (!owl)
    for (const d of [-1, 1]) {
      const up = yay || (happy && d === 1) || (oh && d === -1),
        footY = up ? 200 : down ? 224 : 228
      legs += group(
        path('M17 192 Q42 ' + (up ? 181 : 190) + ' 49 ' + footY, 'none', 11) +
          group(
            oval(0, 0, 20, 11, I, 4) + path('M-14 5Q0 8 15 4', 'none', 2, '#676076'),
            'translate(52 ' + footY + ') rotate(' + (up ? -54 : down ? 18 : -7) + ')',
          ),
        'translate(130 0) scale(' + d + ' 1)',
      )
      const wave = happy && d === 1,
        high = yay || oh || wave,
        handY = high ? 88 : down ? 186 : 158,
        handX = high ? 91 : down ? 70 : 84
      const arm =
        path(
          'M' +
            (k === 0 ? 40 : 51) +
            ' 149 Q' +
            (high ? '89 149' : down ? '79 158' : '89 123') +
            ' ' +
            handX +
            ' ' +
            handY,
          'none',
          11,
        ) +
        group(glove(wave || oh), 'translate(' + handX + ' ' + handY + ') rotate(' + (high ? 14 : -20) + ')')
      if (think && d === 1)
        front = path('M177 152 Q211 190 143 157', 'none', 10) + group(glove(), 'translate(143 157)')
      else arms += group(group(arm, '', wave ? 'waver' : ''), 'translate(130 0) scale(' + d + ' 1)')
    }
  if (k === 0) {
    core =
      path('M82 66L83 39 Q84 11 131 13 Q178 12 178 40 L178 65Z', P, 5) +
      path('M94 39Q99 25 118 25', 'none', 5, W) +
      path('M81 69 L179 68 L178 171 Q176 176 166 184L131 213 L84 175 Q81 174 81 165Z', Y, 5) +
      path('M86 71H101L101 170L87 174Z', '#edac28', 0) +
      path('M165 75L166 166 M96 88L96 103', 'none', 4, '#ffed99') +
      path(
        'M83 171 Q94 176 103 168 Q116 175 130 168 Q145 175 158 168 Q168 175 178 170 L132 215Z',
        '#ffdfa4',
        4.8,
      ) +
      path('M115 201Q132 192 149 200L132 215Z', I, 3) +
      path(
        'M80 74 Q70 70 78 60 Q72 49 83 46Q132 39 177 46Q188 48 182 59 Q189 73 178 74 Q130 67 80 74Z',
        S,
        4.8,
      ) +
      path('M79 60 Q126 53 182 59 M93 54L130 51', 'none', 3.2) +
      path('M106 78L154 78', 'none', 3.8, '#f3b925')
  } else if (k === 1) {
    const wing = path(
      yay || oh
        ? 'M67 147 Q21 109 19 125 Q14 136 28 148 Q15 149 27 164 Q31 169 42 171 Q37 183 64 185 Q77 185 87 166'
        : 'M65 138 C38 142 28 188 50 184 Q52 196 65 190 Q82 200 93 168',
      L,
      5,
    )
    for (const d of [-1, 1]) {
      legs += group(
        path('M88 190Q63 205 85 218 Q114 230 116 200 Q109 186 88 190Z', Y, 4.8) +
          path('M88 216L87 207 M100 218L100 209', 'none', 3),
        'translate(' + (d === 1 ? 260 : 0) + ' 0) scale(' + -d + ' 1)',
      )
      front += group(
        wing,
        'translate(' + (d === 1 ? 260 : 0) + ' 0) scale(' + -d + ' 1)',
        happy && d === 1 ? 'flap' : '',
      )
    }
    core =
      path(
        'M63 66Q45 56 52 39L62 45Q58 29 67 26L98 45Q131 35 162 44L192 25Q201 29 197 45L208 36 Q216 52 197 68 C239 137 208 206 132 209 C54 212 21 140 63 66Z',
        L,
        5,
      ) +
      path('M88 172Q129 188 173 171Q158 204 125 204Q98 203 88 172Z', '#d9c5ff', 0) +
      path('M110 181l4 5 4-5M135 182l4 5 4-6M122 192l4 4 4-4', 'none', 3, '#876aba') +
      path('M130 81C78 19 22 124 83 149Q114 159 130 168Q151 158 175 151C242 126 179 20 130 81Z', C, 0)
    if (think)
      front += path('M192 173Q149 140 134 151Q120 157 126 166Q116 176 132 180Q135 193 164 188', L, 4)
  } else {
    core =
      path('M111 191 Q130 230 150 190Z', S, 5) +
      path('M104 175 Q96 194 112 196L149 196Q164 191 156 178Z', S, 5) +
      path('M103 167 Q90 179 105 183 Q123 188 157 181 Q170 176 157 165Z', W, 4.8) +
      path(
        'M98 168 C92 150 58 146 57 96 C53 6 205 3 204 97 C204 141 170 147 163 167 Q158 179 98 168Z',
        M,
        5,
      ) +
      path('M72 80 Q76 63 92 54', 'none', 8, W) +
      path('M103 55 C110 77 154 60 137 43 C118 31 112 75 159 57', 'none', 6, Y)
    for (const d of [-1, 1])
      top += group(
        path('M-83 65l-15 -9 M-70 45l-22 -23 M-49 28l-5 -15', 'none', 8, Y),
        'translate(130 0) scale(' + d + ' 1)',
      )
  }
  if (oh) bits = path('M16 18l6 23 M26 52l0 1', 'none', 10) + spark(223, 52, 0.64, Y)
  else if (think)
    bits =
      path('M205 38C206 18 241 20 230 42Q217 50 219 58M219 70l0 1', 'none', 7) + oval(204, 78, 4, 4, W, 3)
  else if (sad) bits = path('M31 65l15 13 M27 80l11 11M39 57l11 10', 'none', 4)
  else if (sleep)
    bits = path(
      'M190 67l15 -3 -9 15 14 -4 M208 42l18 -5 -10 20 17 -5 M222 17l19 -5 -10 21 18 -4',
      'none',
      4.6,
    )
  else if (yay)
    bits =
      star(43, 43, 0.76, Y, -14) +
      spark(215, 39, 0.76, Y) +
      spark(27, 163, 0.65, Y) +
      love(217, 168, 0.65, R, 20)
  else
    bits =
      star(28, 95, 0.69, Y, -11) +
      (owl ? love(226, 72, 0.6, R, 15) : path('M224 62l13 -9 M234 80l14 -2', 'none', 5, I))
  if (think || sleep)
    bits = group(bits, owl ? 'translate(90 -4) scale(.68)' : 'translate(56 -3) scale(.82)')
  if (k === 2) top = group(top, 'translate(20 2) scale(.84)')
  if (owl && yay) bits = star(24, 63, 0.75, Y, -14) + spark(217, 39, 0.8, Y) + love(229, 180, 0.54, R, 15)
  const a = down ? 9 : oh ? 3 : think ? 9 : yay ? -11 : owl ? -5 : -9
  const body =
    group(top + legs + arms + core + face(k, m) + front, 'rotate(' + a + ' 130 130)', 'pose') + bits
  return svg(group(body, '', 'character'), '0 0 260 260', 'mascot k' + k + ' m' + m + ' ' + cl)
}
export function badge(k: BadgeKind, c: string = Y) {
  const b: Record<BadgeKind, string> = {
    shield:
      path('M48 8Q66 20 88 21Q91 71 50 92Q10 70 13 21Q30 21 48 8Z', c, 5) +
      path('M48 16Q65 26 80 27Q80 63 49 82Z', '#ffffff50', 0) +
      path('M32 45a18 18 0 0 1 36 0', 'none', 6) +
      path('M30 44H70V69Q47 74 30 69Z', W, 4) +
      path('M50 54V61', 'none', 6),
    key: group(
      path('M43 52C10 61 9 11 37 13C56 13 64 33 56 43L88 73 73 89 65 81 69 75 61 68 56 72Z', c, 5) +
        oval(34, 30, 6, 6, W, 4),
      'rotate(-9 50 50)',
    ),
    mail:
      path('M8 25L90 24L91 81L10 82Z', W, 5) +
      path('M9 26L51 60L90 25Z', c, 4) +
      path('M10 81L40 52M62 51L91 81', 'none', 4) +
      oval(82, 23, 14, 14, R, 4) +
      path('M82 16V24M82 30l0 .1', 'none', 4),
    phone: group(
      path('M29 8H71Q77 9 77 16L76 87Q75 93 68 93L31 92Q23 91 23 84V16Q23 8 29 8Z', c, 5) +
        path('M30 20H70V75H30Z', W, 3.7) +
        path('M47 84H55', 'none', 4) +
        love(51, 48, 0.62, R),
      'rotate(8 50 50)',
    ),
    wifi:
      path('M7 32Q49 -3 93 33M21 49Q48 24 79 49M36 64Q50 52 64 64', 'none', 11) + oval(50, 80, 9, 9, c, 4),
    flame:
      path('M43 5Q76 17 68 44Q79 42 81 29C112 103 5 115 11 59Q13 44 24 31Q25 41 33 44Q51 32 43 5Z', R, 5) +
      path('M50 47Q65 62 63 74C61 92 32 90 33 73Q34 67 41 61Q40 69 46 67Z', Y, 3.7),
    sun:
      star(49, 49, 1.91, c, -6) +
      oval(39, 48, 3.5, 5.5) +
      oval(58, 46, 3.5, 5.5) +
      path('M43 56Q51 63 56 55', 'none', 3.5),
    cup:
      path('M25 24L9 24Q6 50 33 49 M75 24L91 24Q94 50 67 49', 'none', 6) +
      path('M23 14L77 14Q77 55 56 60V74L72 80V88H28V80L44 74V60Q24 55 23 14Z', c, 5) +
      star(50, 35, 0.61, W),
    pencil: group(
      path('M38 13Q38 5 50 5Q62 5 62 13V73L50 95 38 73Z', c, 5) +
        path('M38 25V13Q38 5 50 5Q62 5 62 13V25Z', P, 4) +
        path('M38 73L62 73L50 95Z', C, 4) +
        path('M47 88L53 88', 'none', 5),
      'rotate(34 50 50)',
    ),
    plane:
      path('M6 32L93 9L66 88L46 62L29 73L27 51Z', W, 4) +
      path('M28 51L93 9L43 56L29 73Z', c, 4) +
      path('M45 57L66 88', 'none', 4),
  }
  return svg(group(b[k]), '0 0 100 100', 'badge ' + k)
}

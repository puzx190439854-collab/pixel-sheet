// Moon Tide. A dot leaves the underlying cell untouched.
// Each other character in a stamp paints one cell of this 64 × 52 sheet.
(() => {
  const width = 64, height = 52;
  const data = new Uint8ClampedArray(width * height * 4);
  const palette = {
    K: '191944', N: '32286b', P: '5146af', B: '6564d9', H: '8286fb',
    L: 'b2bcff', I: 'e2ebff', W: 'fffaff', C: 'abedff', A: '4cd0fa',
    T: '2293e1', D: '4060c1', F: 'ef719e', R: 'ffacc5', Y: 'ffcb61',
    S: 'fff3b1', O: 'ed9058', M: 'e298d4'
  };
  function stamp(x, y, rows) {
    rows.forEach((row, j) => {
      [...row].forEach((symbol, i) => {
        if (symbol === '.') return;
        const color = parseInt(palette[symbol], 16);
        if (!palette[symbol] || x+i >= width || y+j >= height) throw Error(row);
        data.set([color >> 16, color >> 8 & 255, color & 255, 255],
                 ((y+j) * width + x+i) * 4);
      });
    });
  }

  // Crescent and scattered starlight.
  stamp(43, 1, [
    '....YYYYS',
    '..YSSSYY',
    '.YSSSY',
    '.SSSY',
    'YSSYO',
    'SSSY',
    'YSSYO',
    'YSSSY....S',
    '.YSSSY..SY',
    '.OYYSSSSSY',
    '..OYYYYYO',
    '....OOO'
  ]);
  const star = ['..Y', '.YSY', 'YSWSY', '.YSY', '..Y'];
  const spark = ['.C', 'CWC', '.C'];
  stamp(4, 14, star);
  stamp(33, 5, star);
  stamp(55, 32, star);
  stamp(5, 37, spark);
  stamp(7, 6, spark);
  stamp(56, 10, spark);
  stamp(39, 14, spark);
  stamp(27, 3, ['Y']);
  stamp(60, 4, ['Y']);
  stamp(32, 12, ['H']);

  // The fluke bends forward just above the foam.
  stamp(42, 15, [
    '..KKK',
    '..KLHKKK',
    '..KIHBHHK',
    '..KLHBBHBK.......KKK',
    '..KHHBBBHBK...KKKHLK',
    '...KHBBBBHBKKKHHHLIK',
    '...KBBBBBHBHHHBBBBHK',
    '....KPBBBBHBBBBBBHK',
    '.....KPPBBBBBBBBBK',
    '......KNPPBBBBPPK',
    '......KBNNPPPPNK',
    '.....KHBBBNNNNK',
    '....KHBBPPPKKK',
    '...KHBBPPPNK',
    '.KKHBBPPPNK',
    'KHHBBPPPNK',
    'KBBBPPPNK',
    'KBBPPPNK',
    'KPPPPNK',
    'KPPPNK',
    'KNNNK'
  ]);

  // Main silhouette. The pale underside curls up into a smile.
  stamp(3, 13, [
    '................KKKKKKKKK',
    '............KKKKLLLLLLLLHKKK',
    '..........KKLIIIIILLLLLHHHHHKK',
    '........KKLIIIILHHHHHHHHHHHHHHKK',
    '......KKLIILHHHHHBBBBBBBBBBBHHHHK',
    '.....KLIIHHHHBBBBBBBBBBBBBBBBBHHHK',
    '....KLILHHHBBBBBBBBBBBBBBBBBBBBHHHK',
    '...KLILHHBBBBBBBBBBBBBBBBBBBBBBBHHHK',
    '...KLLHHBBBBBBBBBBBBBBBBBBBBBBBBBHHHK',
    '..KLHHHBBBBBBBBBBBBBBBBBBBBBBBBBBBHHLKK',
    '..KIHHBBBBBBBBBBBBBBBBBBBBBBBBBBBBBHHLHK',
    '.KLHHBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBHHHHKK',
    '.KLHBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBHHHHKK',
    'KHHBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBHHHHHK',
    'KHHBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBHHHHHHH',
    'KHBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
    'KBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBPPPPPPPPPPP',
    'KPBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBPPPPPPPPPPPPN',
    'KPPBBBBBBBBBBBBBBBBBBBBBBBBBBBBPPPPPPPPPPPPPNK',
    '.KPPBBBBBBBBBBBBBBBBBBBBBBBBBPPPPPPPPPPPPPANK',
    '.KNPPPPBBBBBBBBBBBBBBBBBBBBPPPPPPPPPPPPPPANK',
    '..KNPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPINNK',
    '...KNNPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPIINK',
    '....KKNNPPPPPPPPPPPPPPPPPPPPPPPPPPPIIINK',
    '......KKNNNNPPPPPPPPPPPPPPPPPPPPIIIINNK',
    '........KKKNNNNNNNNNNNNNNNNNNNNNNKKK',
    '...........KKKKKKKKKKKKKKKKKKKKKK'
  ]);
  stamp(4, 30, [
    '.........KK',
    '........KWK',
    '.....KKKWWWK',
    'KKKKKWWWWWWWKK',
    '.KWWWWWWWWWWWWKKK......................KK',
    '..KWIWWWWWWWWWWWWKKKK.............KKKKKI',
    '...KKIIWWWWWWWWWWWWWWKKKKKKKKKKKKKIII',
    '.....KKIIIWWWWWWWWWWWWWWWWWWIIIIIIIL',
    '.......KKKIIIIIIIIIIIIIIIIIIIIIILKK',
    '..........KKKLLLLLLLLLLLLLLLLKKKK',
    '.............KKKKKKKKKKKKKKKK'
  ]);
  stamp(17, 23, [
    '..KKK', '.KKKKK', 'KWWKKKK', 'KWWKKKK', 'KKKKKIK',
    '.KNNNK', '..KKK'
  ]);
  stamp(18, 31, ['.RRRRR', 'RRWRRRF', '.FFFFF']);
  stamp(11, 20, ['..LL', '.IL', 'L']);
  stamp(30, 19, ['.LH....H', 'HHL..LL', '.....H....L']);
  stamp(28, 29, [
    '....KKKK', '..KKLHHHKK', '.KHHHBBBBHK', '.KHBBBBBBBK',
    'KBBBBBBBHPPK', 'KBPPPPBBBBPK', '.KPPPPPPPBBPK',
    '...KNNPPPPPBPK', '......KKNNPPPK',
    '........KKKKK'
  ]);
  stamp(42, 29, [
    'PPPPPPPPPN',
    'PPPPPPPNN',
    'PPPPPPNN',
    'PPPPPNN',
    'PPPPNN',
    'PPPNN',
    'PNNN'
  ]);
  stamp(10, 2, [
    '...AACCC........AAA',
    '..ACWCCAA.....ACWWCA',
    '.ACAAAACAA...ACCACCA',
    '.AA....ACA..ACA...AA',
    '.......ACCAACA',
    'CA..A...ACACC..AC',
    'A...CA..ACAC..ACCA',
    '....ACA.ACCA...AA',
    '.....ACACCA',
    '......ACCAC',
    '.......ACA',
    '........A'
  ]);
  // Curling surf, reflections and spray.
  stamp(1, 42, [
    '......CCWWWC.................................CWWWC',
    '....CWAAACWWC...............................CWCAAWWC',
    '...CAATTA..WC..CCCCC..........CCCCC........CW..TTAACC',
    '.CCATTDDTA.C..CAAAACCWWWWWWWWCCAAACCC..CCCCW..TDDTTAACC',
    'AATTDCCDDTAAAATTDDTTAAAAACCAATTDDTTAACCAATTAATTDDCCTTAAAA',
    '...TAAATTTTTDDDTAAATTTDDTTTTTTTAAATTTTTTAATTDDDDTTAAA',
    '........CCCC.......AATTAAAATTAA.......CCC',
    '.....................CCCCCCC'
  ]);
  stamp(1, 40, ['C....A....CA........................................AA...C']);
  stamp(53, 39, ['.AC', 'AAT']);
  stamp(12, 50, ['CC..A.........................AA....CCC']);
  const image = {width, height, data};
  globalThis.PixelExample = image;
  if (typeof module !== 'undefined') module.exports = image;
})();

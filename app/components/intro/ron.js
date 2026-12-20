// Group similar tones in 2x2 blocks, keeping individual cells for the
// silhouette, eyes, brows and mouth on the 96px canvas.
export const ron = {
  background: "#2b448b",
  palette: {
    a: "#f5dec9", b: "#f85210", c: "#880a03", d: "#ce987e", e: "#380806", f: "#895a57",
    g: "#fdbc5b", h: "#d82c03", i: "#fd8f34", j: "#693c32", k: "#5b0602", l: "#c14621",
    m: "#36203a", n: "#a9786a", o: "#a63012", p: "#e6b397", q: "#ef7945", r: "#fdab78",
    s: "#b61308", t: "#eb3d07", u: "#382f58", v: "#791d09", w: "#764f4e", x: "#d1552b",
    y: "#853625", z: "#fdab49", A: "#371620", B: "#fd9b66", C: "#492f07", D: "#f3ceb2",
    E: "#4d1d2c", F: "#e16737", G: "#d23c0d", H: "#fc7020", I: "#a75f50", J: "#bd8a76",
    K: "#700702", L: "#2f3d7b", M: "#fdbd90", N: "#c11f02", O: "#90260d", P: "#623462",
    Q: "#a01003", R: "#f98a54", S: "#490604", T: "#b33b19", U: "#571309",
  },
  base: [
    "................................................................................................",
    ".................................ccu............................................................",
    "..............................kkSAkccL..........................................................",
    ".............................ck.....Kcu.....kkSucccccK..........................................",
    "............................UsSSL....UK...Kk..LKcckkccKL........................................",
    "..........................EUNNSSSSSA..K..KK..LKScckkcchNNKKKKkk.................................",
    "....................Uk....kkcckQQcKkkSkk.Kk.kkQQNNbbbbQQKKccsscc................................",
    "...................kK....KkkcctsbbhhhhkkSkSSkkQQNNbbtKQQKKccSSccc...............................",
    "..................AA.....SSSkkbbbbHhsccckkSSkkkkNNhKQQsscckSKKeekk..............................",
    "..................AA...AkkSSkkbbbbHHbtcckkSSkkkkNNkkQQssccNsKKeekkc.............................",
    "...................SkkkcttssKKkHHHNNbthhNNQQSSKKKKcccchNKKccKKKKSSk.............................",
    "...................mkkhtttssKKkKHHNNcchhNNQQSSKKKKccccSkKKccthKKSSS...kKP.......................",
    "..................ccQQhtQQccQQKKcHbtssKKkkkkkkSSSScckkKKsshhbbttNNcckkKKKcN.....................",
    ".................KccQQkkQQccQQKKkKQsssKKkkkkkkSSSScckkKKsshhbbttNNcckk....kNO...................",
    "................ccSSSSccccHHHHbbssKKkkkSkNNNQQKKkkSSKKccQQccQQbbhhNNQQk....vtQ..................",
    "...............kULSSSSccciHHHHbbssKKkkKhhhNNQQKKkkSSKKccQQccQQbbhhNNQQQKS...tbs.................",
    "...............k.eSSsssciizzzcKKKKKKKNbbssccNNKKkkSSSSQQhtNNKKKKNNNNcccccc..vHhu................",
    "................ASSSssKFiizzckKKKKKKhHbbssccNNKKkkSSSSQQSKNNKKKKNNNNcccccckKsHhc................",
    "................eSssccKHHHzQKKssNNQiiihtHHbtKKKKKQQQKKSSSSttccbHiiihNsKKQQQQttcc................",
    ".............m..SNsscccbHHHKKKssNNiiiiizHHcKKKQtthQQKKSSSSKtccKKcNzzitthQQQQttcc...u............",
    ".............S.SsskkkkttttcccsbbQiHHzzzziQNNsbbbbbhKKKKKkkStkkKKccczzzbbttthccK....sL...........",
    ".............SLcsskkkkttttccQbbbQHHHzzzztNNNGibbcKKKKKKKkkkhkkKKcccccibbttKKcck...KcL...........",
    ".............SKKkkkkQQttNNQQhhNNhhiizzzbttttiiibccssccccKKcckkSScckkccbHttGGhhNNQQsK............",
    ".............SKKkkkkQQttNNQQhhNNhhiizzbNttbziiqKccssccccKKcckkSScckkccchttGGhhNNQQk.............",
    "........c.y..SKKKKkcNNQQKKNNNNQQsbiiithhHHggggKKNNNNhhQQttNNsskkKKQQhhQQKKQQKKcckkL.............",
    ".......cN.EhCSKKKKttNNQQKKNNNNQQbHiiNshhHHgggcKKNNNNhhQQttNNsskkKKQQhhQQKKQQKKccm...............",
    ".......KNNcctbbbbbbthNkkccttNNttbbQQNNttHHiizKhhbbiittHHttttttNNSSNNQsNNttckccKKSS..............",
    ".......SNNccKhbbbbscKSkkccttNNttQcQQNNttHHiiQKhhbbiittHHttttttNNSSNNbbNNttbbccKKSSK.............",
    ".......SkhtthhccKKkkkkkkoobbbbKKccssNNttHHHHsshhiizzggiiHHiiHGNNkkNNbbiiQkKbttssccEE............",
    "........SktthhccKKkkkkkkoobbbKKKccssNNttHHbssshhiizzggiiHHiiHKNNkkNNbbiiiNKkttssccEE............",
    ".........SSShhcckkKKkkkKttttcckkkkkQbbbbNNQQNNhhHHzzggggiiggHchhSSkkhhizHHQkkkthccSSL...........",
    "..........SSeecckkKKkkKttttccckkhhttbbbbNNQQNNhhHHzzgggbiiggcchhoSkkhhNbHHtQkkKtccSS............",
    "...........eeeQQQQQQKhtthhcckkKKhhttQQccccssssbbiizzzittzzgbssFFllkksshhbbttcckkQQSu............",
    ".........meeeeQQQQQQtttthKcckkKKhhttQQccccssssbbiizzbhttzzzcssFFllkksshhbbttcckkQQS.............",
    "........SSQQQQNNNNQccQccsskkcchhKKctbtNNsKKbbbbbHHHNhhbbiiQQttBBRRTkKKhhQQbbhhQQccS.............",
    ".......eSSQQQQNNNNbbbbccsskkcchhKKkkkKNNQbbbbbbbNssNhhbbHQQQttBBRRqlKKhhQQbbhhQQccQQcKK.........",
    ".......eccKKQQSSkkGbbbbthkcchhtcccKKNNcchhhhhhccNNNNbbbbssNNGBMMMMRRlkkkQQKtNkcchhcccK..........",
    "......ee.LKKQQSSkkKKcccKkkcchhtkccKKNNcchhhhhhccNNNNbbbQssNNqMMMMMRRFokkQQKttccchhcc............",
    "......e..eccQeSSSSkkKKKKkkttttQQKKKtttcQttQQKKNhNNttbtllFNNRMMMMMMrrFFKKKKKthhkkSSNN............",
    "......S..ScceeSSSSkkKKKKkkttttQQkhttttKtttQQKKkkNNttKKllFFqMMMMMMMrrFFKKKKKthhkkSSNNL...........",
    "......L.LkeeeKhhNNQQKKkkKthhssKKccccccQttQcKkkkkkkkkKOlFFRrMMMMMrMMrBqxkkkNNcckkkSKKL...........",
    "........LSeeshhhNNQQKKKttthhssKKcccccctQKKOlRBRFKvKKvOlFBMMMMMlsKKKKKKxTkkNNcckkkLKK............",
    "........LeccNNtQKKKKccttccKKkkQQkkkkNhKKKlFqBBRqFxllllxqrMMMMlovKKKKKcKTKKhkKKKKkLkL............",
    ".........eccNNKkKKKKcckkccKKkkQQkkkkkSKKxFFxToOvvvoTlxxqBMMrFoooTFBBBqlOKKkKKKKK................",
    ".........mQQSSKKSSeeeeeeccKQhhhhssKKooFFqFTeeeAJJnUUTlxqBMMBoOOeeeeeOqFOSScccckL................",
    ".........kQQSSKKSSeeeeeecchthhhhssKKooFFqleeeyyaaDDJvlFqrMMFoUeenJJweOxUSScccckkSNo.............",
    "........LKSSkkeekkSKtthhNNssQtttQQkkFFBBqUSvvOaaaaaplxRRBDMxTeeOaaadjSTeeecchhttss..............",
    "........LSSSkkeekktttthhNNssttttQQkkFFBBRlTTODaaaaapBrrBBMMxxUUvaaapnvoeeecchhttss..............",
    ".........uAASSeessssQQNhtttttNssssccxxMMMBqqRDaaDrqqRMrBBMBqxBdDaaDJoloeSSkkkkkkK...............",
    "..........AASSeessssQQkkkKQQKkssssccxxMMMMrqRRqqFFqRMMrBBrBRlxBBBBqFlxTeSSkkkkkk................",
    "...........eeeKKsskkeeeevveekkNNKKooRRrrMMMMrrRRRRMMMMBBrrrrqTrrBBFFRRTeKKSe....................",
    "...........meeKKsskkeeoTvveekkNNKKooRRrrMMMMrrRRRRMMMMBBrrrrRGrrBBrrRRoSKKe.....................",
    "............eeccSSSSeoxxxxlKvvSSssoNRRBBrrrrrrrrrrrrrrrrrrrrBBGBrrBBRRKKce......................",
    ".............AccSSSSeFxxrBFTvvSSssFFRRBBrrrrrrrrrrrrrrrrrrrrBBRGrrBBRRKKQ.......................",
    ".............SeeKKkkeFBBrxoovvlcOOqqRRBBBBMMMMrrMMMMMMrrqqMMrBxxrrBBFFSSccu.....................",
    "...........eSkeeKKkkeFBBMToovvrqOOqqRRBBBBMMMMrrMMMMMMrrqqFFFxxxrrBBFFSSL.......................",
    "............LL.ekkkkeeBBBTTlTTrrqqBBBBBBBBrrMMMMMMMMMMlleellvvOOrrBBqoS.........................",
    "...............SkkkkeelBBMrqTTvBqqBBBBBBBBrrMMMMMMMMMMlllqllvvOrrrBBFcE.........................",
    "...............SeekkeeeqRRRRrrrrBBBBBBBBrrMMMMMMMMMMMMMMrrqqllBBrrRRF.c.........................",
    "...............S.ekkeeeeRRRRrrrrBBBBBBBBrrMMMMMMMMMMMMMMrrqqllBBrrRRf...........................",
    "...............eL.eeeeKKeoRBrrrrxxBBBBBBBBrrMMMMMMMMMMMMMMMMrrrrrrFF............................",
    "...................eeeKKeeSqrrrrxxBBBBBBBBrrMMMMMMMMMMMMBlxxrrrrrrFF............................",
    "....................eeNNSSeeSSUUvvRRBBBBBBrrrrMMMMMMMBROOOOOoBrrBBq.............................",
    ".....................sNNSSeeSSUUvvRRBBBBBBrrrrMMMMMrqTeeAAAevlrrBBF.............................",
    "...................ccNNSKKkkeeeOTTqqBBBBBBBBrrMMMMMqUeeeeeeeeorrRR..............................",
    ".....................AeeKKkkeeeTTTOqBBBBBBBBrrMMMMMMRRRBBRRqFqrrRR..............................",
    "....................SSSScccceeelqqoTqqBBBBBBBBrrMMMMMMrrrrBRqrrrq...............................",
    "......................LKcccceeexqqqoqqBBBBBBBBrrrrMMMMrBBqqFRrrqF...............................",
    ".......................KcckkkkexqqqqllqqBBBBBBBBrrrrrrFFovxxRRqq................................",
    ".......................mcckkkkeFqqqqllqqBBBBBBBBrrrrrrFFFxxxRRqq................................",
    "........................kk.eSSSqqqrrFxTTxxBBBBBBBBrrrrBBRRRRRRq.................................",
    "........................kk.uSSSqqqrrrFTTxxBBBBBBBBrrrrBBRRRRRRw.................................",
    "............................SSxxqqrrBBxxoooFqRRRBBrrMMMMMMMMBF..................................",
    "............................SSxxqqrrBBxxooOOoFRRBBrrMMMMMMMMq...................................",
    ".............................UqqRRrrrrRRFFTTvvxFFFBBrrMMMMBBI...................................",
    ".............................SqqRRrrrrRRFFTTvvvvFFBBrrMMMMBB....................................",
    "............................mOqqRRrrrrrrRRxxTTvvUUvvqqqqqqFw....................................",
    ".....................SeeeeeeeoqqRRrrrrrrRRxxTTvvUUvvUUUUUU......................................",
    "...................eeQssKKSSSFRRBBrrMMrrBBRRFFoovvOOllU.........................................",
    ".................eSSssssKKSSvqRRBBrrMMrrBBRRFFoovvOOll..........................................",
    "..............SSkkssccSSeeevqqBBBBBBMMrrBBrrRRllTTFFqU..........................................",
    "............LSSSkkssccSSeevxqqBBBBBBMMrrBBrrRRllTTFFqU..........................................",
    "............kkssssssQQeeewxFqqrrrrBBMMMMBBBBRRxxFFqqqU..........................................",
    "...........ekkssssssQQeefDDpqqrrrrBBMMMMBBBBRRxxFFqqj...........................................",
    "..........SSKKQQssssssseepDDDqrrrrrrrrMMrrqqFFqqBBRRU...........................................",
    "..........SSKKQQsssssssssSwDDDrrrrrrrrMMrrqqFFqqBBRReeu.........................................",
    ".........LeeeeSSkkKKssssssKKpDDDMMMMrrrrMMqqFFRRrrBvkkee........................................",
    "......SSeSeeeeSSkkKKssssssKKkSDDMMMMrrrrMMqqFFRRrryUkkeeeee.....................................",
    ".....SKKkkssssssssccccQQQQssssSUIDDpMMrrrrBBFFBBrrUUeeKKccKKu...................................",
    "....eSKKkkssssssssccccQQQQsssssskkyDMMrrrrBBFFBBrlUUeeKKccKKSm..................................",
    "....eeccsssssssskkssssQQkkKKQQssssQQJDDDBBBBBBrrqqllUeeecccccc..................................",
    "....eecceeeeeeeSkkssssQQkkKKQQssssQQSUDDBBBBBBrrqqllxeeecccccc..................................",
    "...eeeeekkeekkeeeeSSKKssQQkkSSkkccssQQSJddDDppBBRRRRFveesscceeSSKK..............................",
    "..eSeeeekkQQkkeeeeSSKKssQQkkSSkkccssQQSEddJJppDnRRRRqTeesscceeSSKKSS............................",
    ".eSSKKQQQQQQQQQQQQKKeeSSssssQQkkSSkkssKKenwwnnnnwwRRxekksskkeeQQQQkke...........................",
    ".eSSKKQQQQQQQQQQQQKKeeSSssssQQkkSSkkssKKSewwnnnnwwFyeekksskkeeQQQQkkem..........................",
  ],
};

// After the blink, follow Ginny one pixel closer as she approaches.
const eyes = {
  wide: [
    ["qFToeeeeeevUTl", "qleJDdeeeeDavl", "qUSaaeeeevadlx", "RlTDaUeevDaDBr", "MBqqDdvvDDqqRM"],
    ["oOveeeeeOqF", "oUeDeeeedOx", "TOaDeeevaST", "xUDaveevaDo", "xBqDdvvdqlo"],
  ],
  worried: [
    ["qFTRqqFFqFUTTl", "qlveeeeeeevJvl", "qUSdeeeeDaadlx", "RlTDveeeDaaDBr", "MBqqdvvDDpqqRM"],
    ["oOqRRRFqOqF", "oUveeeeevOx", "TODeeevaaST", "xUDeeevaDDo", "xBqdvvdDqlo"],
  ],
  soft: [
    ["qFTRBBRRqFFUTl", "qlxRRBBRRqxxvl", "qUSveeeeeeeOlx", "RlTDveeeDaaDBr", "MBqqRRRRRqqqRM"],
    ["oOqBBBRROqF", "oUFRRRqFxOx", "TFveeeeevST", "xUDeeevaDDo", "xBBBRRRqolo"],
  ],
  half: [
    ["qFTRBBRRqFFUTl", "qlxRRBBRRqxxvl", "qUSveeeeeeeOlx", "RlTDaUeevDaDBr", "MBqqRdvvDrqqRM"],
    ["oOqBBBRROqF", "oUFRRRqFxOx", "TFveeeeevST", "xUDaveevaDo", "xBqRdvvdqlo"],
  ],
  closed: [
    ["qFTRBBRRqFFUTl", "qlxRRBBRRqxxvl", "qUFRrBBBRqqplx", "RlTTxFqqFFTqBr", "MBqoveeeeevORM"],
    ["oOqBBBRROqF", "oUFRRRqFxOx", "TFqBBBBqFST", "xUUFqqqqnvo", "xBoveeeevlo"],
  ],
};

// The lips stay slightly parted for a breath after “You’re alive!”.
const lips = {
  thin:    ["MMMMMMMBrrrrrBr", "MMMMMBRRRRRrBrr", "MMrqToooovvolrr", "MMqxOeeeeeeloBr", "MMMRRRBBRRqFqrr", "MMMMMMrrrrBRqrr"],
  round:   ["MMMMMMBlxxrrrBr", "MMMMMROvvvOrBrr", "MMMMBveeeevlrrr", "MMMMqUeeeeevRBr", "MMMMROveeevFqrr", "MMMMMBRqFFqBqrr"],
  open:    ["MMMMMMBlxxrrrBr", "MMMMBROOOOOoBrr", "MMrqTeeAAAevlrr", "MMqUeeeeeeeeorr", "MMRveeeeeeevRrr", "MMMBxOOOOOqBqrr"],
  shout:   ["MMMMMBlxxxrrrBr", "MMMBTveeeeevTrr", "MMqUaaaaaaaduBr", "MMOeeeeeeeeeeor", "MMveeeeeeeeeevr", "MMROvSSSSSSvoBr", "MMMBqxxxxxxqBrr"],
  breath:  ["MMMMMMMBrrrrrBr", "MMMMMBRRRRRrBrr", "MMMMqTOOOOolrrr", "MMRqUeeeeeUoRBr", "MMRxRBBBBRRxqrr", "MMMMMMrrrrBRqrr"],
  pressed: ["MMMMMMMBrrrrrBr", "MMMMMBRRRRRrBrr", "MMMMBRqqqRRrBrr", "MMRqTvvvvvvTqBr", "MMRxRBBBBRRxqrr", "MMMMMMrrrrBRqrr"],
};

export function drawRon(paint, lids, mouth) {
  // Lift the inner ends of both brows, holding the tension through the blink.
  if (lids !== "soft" && lids !== "hug") {
    paint(43, 41, ["      KKKKo", "   qTovvvTF", "qTovTlFqRqx"]);
    paint(60, 39, ["  lx", " lovvvT", "MloKKKKvoT", "MqFFlooKKK", "FqRBBRFFqql"]);
  }
  const [near, far] = eyes[lids === "hug" ? "closed" : lids];
  paint(40, 44, near);
  paint(60, 44, far);
  if (lips[mouth]) paint(49, 61, lips[mouth]);
}

// Themes and business groups, picked by hand. The exchange files HAL and a cable
// maker under the same heading, so "defence stocks" needs a list of its own.
// A company can be in several. scripts/check-market.mts fails on an unknown symbol.

export type Theme = {
  id: string;
  name: string;
  kind: "theme" | "group";
  /** What ties these companies together, in one line. */
  about: string;
  /** Other words people use for it. The typed search reads these. */
  words: string;
  symbols: string[];
};

const list = (s: string) => s.trim().split(/\s+/);

export const THEMES: Theme[] = [
  { id: "defence", name: "Defence", kind: "theme", about: "Aircraft, missiles, warships, radars and the parts inside them.", words: "defense, military, aerospace, raksha, रक्षा, warship, missile, drone",
    symbols: list("HAL BEL BDL MAZDOCK COCHINSHIP GRSE DATAPATTNS PARAS ZENTEC ASTRAMICRO APOLLO MTARTECH MIDHANI BEML SOLARINDS DYNAMATECH AXISCADES AZAD PTCIL BHARATFORG AEQUS") },
  { id: "railways", name: "Railways", kind: "theme", about: "Wagons, coaches, signalling, track work and railway finance.", words: "rail, train, रेलवे, wagon, vande bharat, metro",
    symbols: list("IRFC RVNL IRCON RITES RAILTEL IRCTC CONCOR TITAGARH JWL TEXRAIL BEML HBLENGINE KEC") },
  { id: "electric-vehicles", name: "Electric vehicles", kind: "theme", about: "Electric scooters, buses and cars, and the batteries and parts they need.", words: "EV, e-scooter, battery, lithium, इलेक्ट्रिक",
    symbols: list("OLAELEC ATHERENERG TVSMOTOR BAJAJ-AUTO M&M TMPV OLECTRA JBMA EXIDEIND ARE&M SONACOMS GREAVESCOT UNOMINDA RTNINDIA HSCL NEOGEN") },
  { id: "solar", name: "Solar", kind: "theme", about: "Solar panels, cells and glass, solar farms and solar pumps.", words: "solar energy, panel, module, सौर, pm surya ghar",
    symbols: list("WAAREEENER PREMIERENE VIKRAMSOLR WEBELSOLAR EMMVEE SAATVIKGL ACMESOLAR ADANIGREEN NTPCGREEN KPIGREEN SWSOLAR WAAREERTL BORORENEW SHAKTIPUMP OSWALPUMPS UTLSOLAR TATAPOWER") },
  { id: "wind-and-hydro", name: "Wind and hydro", kind: "theme", about: "Wind turbines, hydro plants and the lender that funds green power.", words: "renewable, green energy, clean energy, windmill, hydro, पवन",
    symbols: list("SUZLON INOXWIND INOXGREEN ADANIGREEN NTPCGREEN JSWENERGY NHPC SJVN IREDA KPIGREEN") },
  { id: "power-grid", name: "Power grid equipment", kind: "theme", about: "Transformers, switchgear, towers and lines that carry electricity.", words: "transformer, transmission, T&D, grid, electrical equipment",
    symbols: list("POWERGRID ADANIENSOL POWERINDIA GVT&D SIEMENS ENRIN ABB CGPOWER BHEL TARIL VOLTAMP ATLANTAELE KEC KPIL TRANSRAILL SKIPPER APARINDS QPOWER SCHNEIDER TDPOWERSYS TECHNOE") },
  { id: "electronics", name: "Electronics and chips", kind: "theme", about: "Factories that assemble phones, appliances and circuit boards, and early chip plants.", words: "semiconductor, EMS, electronics manufacturing, chip, PCB, सेमीकंडक्टर",
    symbols: list("DIXON KAYNES SYRMA AMBER PGEL AVALON CPPLUS CGPOWER TATAELXSI OPTIEMUS NETWEB") },
  { id: "data-centres", name: "Data centres", kind: "theme", about: "Builders, owners and equipment makers for data centres.", words: "data center, cloud, server, AI infrastructure",
    symbols: list("NETWEB ANANTRAJ TECHNOE BBOX TATACOMM ADANIENT BHARTIARTL AURIONPRO STLTECH HFCL") },
  { id: "government-owned", name: "Government-owned (PSU)", kind: "theme", about: "Companies where the central government holds the controlling stake.", words: "PSU, public sector, sarkari, सरकारी, navratna, maharatna, miniratna",
    symbols: list("SBIN BANKBARODA PNB CANBK UNIONBANK INDIANB BANKINDIA MAHABANK CENTRALBK IOB UCOBANK LICI GICRE NIACL ONGC OIL IOC BPCL HINDPETRO GAIL COALINDIA NTPC NTPCGREEN POWERGRID NHPC SJVN NLCINDIA PFC RECLTD IREDA IRFC HUDCO IFCI HAL BEL BDL MAZDOCK COCHINSHIP GRSE MIDHANI BEML BHEL RVNL IRCON RITES RAILTEL IRCTC CONCOR NBCC ENGINERSIN SAIL NMDC NSLNISP NATIONALUM HINDCOPPER MOIL RCF NFL FACT MMTC MSTCLTD ITI SCI HEMIPROP CHENNPETRO MRPL") },
  { id: "government-banks", name: "Government banks", kind: "theme", about: "Banks controlled by the central government.", words: "PSU bank, public sector bank, sarkari bank, सरकारी बैंक",
    symbols: list("SBIN BANKBARODA PNB CANBK UNIONBANK INDIANB BANKINDIA MAHABANK CENTRALBK IOB UCOBANK") },
  { id: "private-banks", name: "Private banks", kind: "theme", about: "Banks without a controlling government stake.", words: "private sector bank, निजी बैंक",
    symbols: list("HDFCBANK ICICIBANK AXISBANK KOTAKBANK INDUSINDBK FEDERALBNK IDFCFIRSTB YESBANK RBLBANK BANDHANBNK CUB KARURVYSYA KTKBANK SOUTHBANK TMB CSBBANK DCBBANK") },
  { id: "small-finance-banks", name: "Small finance banks", kind: "theme", about: "Banks that mostly lend small amounts to people without much credit history.", words: "SFB, microfinance bank",
    symbols: list("AUBANK EQUITASBNK JSFB UJJIVANSFB") },
  { id: "housing-finance", name: "Housing finance", kind: "theme", about: "Lenders whose main business is home loans.", words: "home loan, HFC, housing loan, affordable housing",
    symbols: list("BAJAJHFL LICHSGFIN PNBHOUSING AADHARHFC AAVAS APTUS CANFINHOME HOMEFIRST HUDCO INDIASHLTR SAMMAANCAP") },
  { id: "capital-markets", name: "Stock market businesses", kind: "theme", about: "Exchanges, brokers, fund houses and the companies that keep their records.", words: "broker, exchange, AMC, mutual fund, capital market, depository, wealth",
    symbols: list("BSE MCX CDSL CAMS KFINTECH ANGELONE GROWW MOTILALOFS NUVAMA ANANDRATHI 360ONE IIFLCAPS JMFINANCIL SHAREINDIA CHOICEIN PRUDENT HDFCAMC ICICIAMC NAM-INDIA UTIAMC ABSLAMC CRAMC") },
  { id: "insurance", name: "Insurance", kind: "theme", about: "Life, health and general insurers, and where policies are compared.", words: "life insurance, health insurance, बीमा",
    symbols: list("LICI HDFCLIFE SBILIFE ICICIPRULI ICICIGI GODIGIT NIACL GICRE STARHEALTH NIVABUPA CANHLIFE MFSL POLICYBZR") },
  { id: "hospitals", name: "Hospitals", kind: "theme", about: "Hospital chains and speciality clinics.", words: "healthcare, hospital chain, अस्पताल",
    symbols: list("APOLLOHOSP MAXHEALTH FORTIS NH MEDANTA ASTERDM KIMS RAINBOW JLHL YATHARTH PARKHOSPS HCG AGARWALEYE") },
  { id: "contract-drug-makers", name: "Contract drug makers", kind: "theme", about: "Companies that develop or make medicines for other drug companies.", words: "CDMO, CRAMS, API, contract research, CRO",
    symbols: list("DIVISLAB SYNGENE ANTHEM COHANCE SAILIFE LAURUSLABS PPLPHARMA NEULANDLAB BLUEJET ONESOURCE AARTIPHARM JUBLPHARMA AKUMS") },
  { id: "internet", name: "Internet companies", kind: "theme", about: "Apps and websites for food, payments, shopping, travel and jobs.", words: "new age, startup, app, e-commerce, tech startup, quick commerce, fintech",
    symbols: list("ETERNAL SWIGGY PAYTM POLICYBZR NYKAA MEESHO GROWW LENSKART FIRSTCRY IXIGO URBANCO NAUKRI INDIAMART JUSTDIAL CARTRADE DELHIVERY PWL HONASA MAPMYINDIA PINELABS BLACKBUCK") },
  { id: "jewellery", name: "Jewellery", kind: "theme", about: "Jewellers and the laboratory that certifies their stones.", words: "gold, diamond, jeweller, सोना, गहने",
    symbols: list("TITAN KALYANKJIL SENCO PNGJL THANGAMAYL PCJEWELLER SKYGOLD BLUESTONE IGIL") },
  { id: "hotels-and-travel", name: "Hotels and travel", kind: "theme", about: "Hotels, airlines, ticketing and visa services.", words: "tourism, hotel, airline, travel, पर्यटन",
    symbols: list("INDHOTEL ITCHOTELS EIHOTEL CHALET LEMONTREE THELEELA SAMHI INDIGO IRCTC TBOTEK IXIGO THOMASCOOK TRAVELFOOD BLS") },
  { id: "restaurants", name: "Restaurants and food delivery", kind: "theme", about: "Pizza, burger and chicken chains, and the apps that deliver them.", words: "QSR, fast food, pizza, burger",
    symbols: list("JUBLFOOD DEVYANI SAPPHIRE WESTLIFE RBA TRAVELFOOD ETERNAL SWIGGY") },
  { id: "liquor", name: "Liquor", kind: "theme", about: "Makers of whisky, beer and other spirits.", words: "alcohol, beer, whisky, spirits, breweries, शराब, daru",
    symbols: list("UNITDSPR UBL RADICO ABDL TI PICCADIL") },
  { id: "sugar-and-ethanol", name: "Sugar and ethanol", kind: "theme", about: "Sugar mills, and the plants that turn cane and grain into fuel.", words: "ethanol blending, sugar mill, चीनी, distillery",
    symbols: list("BALRAMCHIN TRIVENI EIDPARRY RENUKA DCMSHRIRAM INDIAGLYCO PRAJIND") },
  { id: "farming", name: "Farming", kind: "theme", about: "Fertiliser, crop protection, seeds, feed and tractors.", words: "agriculture, agri, fertiliser, pesticide, kisan, kheti, खेती, rural, monsoon",
    symbols: list("COROMANDEL CHAMBLFERT DEEPAKFERT FACT GNFC GSFC NFL PARADEEP RCF PIIND UPL BAYERCROP RALLIS SHARDACROP SUMICHEM KSCL GODREJAGRO AVANTIFEED ESCORTS") },
  { id: "cables", name: "Cables and wires", kind: "theme", about: "Makers of household wires and power cables.", words: "wire, cable",
    symbols: list("POLYCAB KEI HAVELLS RRKABEL FINCABLES DIACABS APARINDS VGUARD") },
  { id: "water", name: "Water", kind: "theme", about: "Water treatment, pipes and pumps.", words: "water treatment, sewage, pipe, jal jeevan, पानी",
    symbols: list("WABAG IONEXCHANG EIEL WELENT ELECTCAST JINDALSAW WELCORP KIRLOSBROS SHAKTIPUMP") },
  { id: "roads-and-construction", name: "Roads and construction", kind: "theme", about: "Companies that build highways, bridges, tunnels and buildings.", words: "infra, infrastructure, highway, EPC, सड़क, construction",
    symbols: list("LT IRB DBL HGINFRA KNRCON PNCINFRA ASHOKA NCC HCC AFCONS AHLUCONT CEMPRO NBCC WELENT RVNL IRCON") },
  { id: "ports-and-shipping", name: "Ports and shipping", kind: "theme", about: "Ports, ships, shipyards and container movers.", words: "port, shipyard, shipbuilding, logistics, जहाज",
    symbols: list("ADANIPORTS JSWINFRA GPPL SCI GESHIP COCHINSHIP MAZDOCK GRSE CONCOR") },
  { id: "city-gas", name: "City gas", kind: "theme", about: "Piped cooking gas and CNG pumps, and the companies that supply them.", words: "CNG, PNG, natural gas, LNG",
    symbols: list("IGL MGL ATGL GAIL PETRONET") },
  { id: "steel", name: "Steel", kind: "theme", about: "Makers of steel, stainless steel and steel tubes.", words: "iron, metal, इस्पात, steel pipe",
    symbols: list("TATASTEEL JSWSTEEL JINDALSTEL SAIL JSL SHYAMMETL NSLNISP GPIL GALLANTT JAYNECOIND JAIBALAJI APLAPOLLO") },
  { id: "real-estate", name: "Real estate", kind: "theme", about: "Builders of homes, offices and malls.", words: "realty, property, builder, housing, ज़मीन, ghar",
    symbols: list("DLF LODHA GODREJPROP OBEROIRLTY PRESTIGE BRIGADE SOBHA PHOENIXLTD PURVA SIGNATURE SUNTECK ANANTRAJ ABREL") },
  { id: "tyres", name: "Tyres", kind: "theme", about: "Tyre makers, whose costs follow the price of rubber and crude oil.", words: "tire, rubber, टायर",
    symbols: list("MRF APOLLOTYRE CEATLTD JKTYRE BALKRISIND") },
  { id: "paints", name: "Paints", kind: "theme", about: "Paint makers, including the newer challengers.", words: "paint, colour, पेंट",
    symbols: list("ASIANPAINT BERGEPAINT KANSAINER INDIGOPNTS JSWDULUX GRASIM") },

  { id: "tata-group", name: "Tata", kind: "group", about: "Listed companies of the Tata group.", words: "tata group, टाटा",
    symbols: list("TCS TITAN TMPV TMCV TATASTEEL TATAPOWER TRENT TATACONSUM INDHOTEL TATACAP VOLTAS TATACOMM TATAELXSI TATACHEM TATATECH TATAINVEST TTML TEJASNET RALLIS") },
  { id: "adani-group", name: "Adani", kind: "group", about: "Listed companies of the Adani group.", words: "adani group, अडानी",
    symbols: list("ADANIENT ADANIPORTS ADANIGREEN ADANIPOWER ADANIENSOL ATGL AMBUJACEM ACC ORIENTCEM") },
  { id: "reliance-group", name: "Reliance", kind: "group", about: "Reliance Industries and listed companies it controls or backs.", words: "ambani, mukesh ambani, रिलायंस, jio",
    symbols: list("RELIANCE JIOFIN NETWORK18 ALOKINDS JUSTDIAL SWSOLAR") },
  { id: "birla-group", name: "Aditya Birla", kind: "group", about: "Listed companies of the Aditya Birla group.", words: "birla, बिड़ला",
    symbols: list("GRASIM ULTRACEMCO HINDALCO ABCAPITAL ABFRL ABLBL ABREL ABSLAMC IDEA INDIACEM") },
  { id: "bajaj-group", name: "Bajaj", kind: "group", about: "Listed companies of the Bajaj group.", words: "बजाज",
    symbols: list("BAJFINANCE BAJAJFINSV BAJAJ-AUTO BAJAJHLDNG BAJAJHFL MAHSCOOTER BAJAJELEC") },
  { id: "jsw-group", name: "JSW", kind: "group", about: "Listed companies of the JSW group.", words: "jindal, sajjan jindal",
    symbols: list("JSWSTEEL JSWENERGY JSWINFRA JSWCEMENT JSWDULUX") },
  { id: "murugappa-group", name: "Murugappa", kind: "group", about: "Listed companies of the Chennai-based Murugappa group.", words: "chola",
    symbols: list("CHOLAFIN CHOLAHLDNG TIINDIA CGPOWER COROMANDEL EIDPARRY CARBORUNIV") },
];

export const findTheme = (id: string | undefined) => THEMES.find((t) => t.id === id) ?? null;
const MEMBERS = new Map(THEMES.map((t) => [t.id, new Set(t.symbols)]));
export const inTheme = (id: string, symbol: string) => MEMBERS.get(id)?.has(symbol) ?? false;
export const themesOf = (symbol: string) => THEMES.filter((t) => inTheme(t.id, symbol));

/** The theme a sentence names outright, such as "defence" in "defence ke achhe stocks". Longest name first. */
export function themeIn(text: string): Theme | null {
  const low = ` ${text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}&]+/gu, " ")} `;
  const hits = THEMES.flatMap((t) => [t.name.replace(/\s*\(.*?\)/, ""), ...t.words.split(",")].map((w) => ({ t, w: w.trim().toLowerCase() })))
    // Two-letter words such as "ti" turn up by accident.
    .filter(({ w }) => w.length > 2 && low.includes(` ${w} `));
  return hits.sort((a, b) => b.w.length - a.w.length)[0]?.t ?? null;
}

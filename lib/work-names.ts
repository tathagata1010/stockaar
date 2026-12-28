// What a company does, in the words people use.
import industries from "./industries.json";
import { NSE_SYMBOLS } from "./nse-symbols";

/** NSE's own headings, in the words people use. */
export const WORK: Record<string, string> = {
  "Computers - Software & Consulting": "IT services", "Computers Hardware & Equipments": "Computer hardware", "Non Banking Financial Company (NBFC)": "Loan companies", "Residential, Commercial Projects": "Homes and offices",
  "2/3 Wheelers": "Two and three wheelers", "Passenger Cars & Utility Vehicles": "Cars", "E-Retail/ E-Commerce": "Online shopping", "Stockbroking & Allied": "Stockbroking", "Breweries & Distilleries": "Beer and spirits", "Auto Components & Equipments": "Car parts",
  "Refineries & Marketing": "Oil refining and petrol pumps", "Pesticides & Agrochemicals": "Crop protection", "Speciality Retail": "Shops", "Diversified Retail": "Department stores", "IT Enabled Services": "Outsourced services", "Household Appliances": "Home appliances",
  "Civil Construction": "Construction", "Hospital": "Hospitals", "Compressors, Pumps & Diesel Engines": "Pumps and engines", "Pharmaceuticals": "Medicines", "Gems, Jewellery And Watches": "Jewellery and watches", "Hotels & Resorts": "Hotels", "Telecom - Cellular & Fixed line services": "Mobile networks",
  "Chemicals & Petrochemicals": "Chemicals", "Petroleum Products": "Oil and fuel", "Non - Ferrous Metals": "Metals other than steel", "Integrated Power Utilities": "Power companies", "Electrical Equipment": "Electrical goods", "Food Products": "Food", "Consumer Durables": "Goods for the home", "Specialty Chemicals": "Speciality chemicals",
  "Financial Institution": "Development lenders", "Holding Company": "Holding companies", "Investment Company": "Holding companies", "Diversified FMCG": "Everyday goods", "Asset Management Company": "Fund houses", "Business Process Outsourcing (BPO)/ Knowledge Process Outsourcing (KPO)": "Outsourced office work", "Financial Technology (Fintech)": "Payments and fintech",
  "Depositories, Clearing Houses and Other Intermediaries": "Market record keepers", "Healthcare Research, Analytics & Technology": "Drug research services", "Cement & Cement Products": "Cement", "Personal Care": "Soap, shampoo and beauty", "Tour, Travel Related Services": "Travel services",
  "Telecom - Equipment & Accessories": "Telecom equipment", "Telecom - Infrastructure": "Telecom towers and cables", "Port & Port services": "Ports", "Airport & Airport services": "Airports", "Media & Entertainment": "Media and entertainment", "Healthcare Service Provider": "Clinics and tests", "Internet & Catalogue Retail": "Online services", "Private Sector Bank": "Private banks", "Public Sector Bank": "Government banks", "Other Bank": "Small finance banks", "Housing Finance Company": "Home loan companies", "Ship Building & Allied Services": "Shipbuilding", "Aerospace & Defense": "Aerospace and defence", "Dyes And Pigments": "Dyes and pigments", "Film Production, Distribution & Exhibition": "Films and cinemas", "TV Broadcasting & Software Production": "Television", "Trading & Distributors": "Trading",
};

const INDUSTRY = industries as Record<string, { basic: string; broad: string }>, SECTOR = new Map(NSE_SYMBOLS.map((e) => [e.symbol, e.sector as string]));
/** NSE's heading for an industry in plain words, or the heading itself. */
const PLAIN = new Map(Object.entries(WORK).map(([k, v]) => [k.toLowerCase().replace(/\s*\/\s*/g, "/"), v]));
export const workName = (heading: string) => PLAIN.get(heading.toLowerCase().replace(/\s*\/\s*/g, "/")) ?? heading.replace(/\s*&\s*/g, " and ").replace(/\bAnd\b/g, "and");
/** A company's line of work: "Paints", "Medicines". */
/** Filed under a heading that hides what they are known for. */
const KNOWN_FOR: Record<string, string> = { SWIGGY: "Food delivery", ETERNAL: "Food delivery" };
export const workOf = (symbol: string): string => KNOWN_FOR[symbol] ?? (INDUSTRY[symbol]?.basic ? inLine(workName(INDUSTRY[symbol].basic)).replace(/^[a-z]/, (c) => c.toUpperCase()) : SECTOR.get(symbol) ?? "");

/** Names and initials that keep their capitals in the middle of a sentence. */
const PROPER = /^(india|indian|indias|america|american|americas|europe|european|asia|africa|african|russia|brazil|china|japan|germany|bangladesh|indonesia|vietnam|mexico|netherlands|hong|kong|united|kingdom|states|cr|airtel|bazaar|bhilai|bokaro|durgapur|rourkela|salem|butterfly|digiphoto|ennature|fenesta|globalbees|hyperpure|jaguar|land|rover|lloyd|movie|neelachal|ispat|nigam|novelis|pantaloons|propel|railneer|shriram|sunflame|tata|visa|visvesaraya)$/i;
/** "Speciality Chemicals" within a sentence: "speciality chemicals". Names, initials and mixed capitals stay. */
export const inLine = (s: string) => ((s.match(/\b[A-Z]{5,}\b/g) ?? []).length > 1 ? s.replace(/\b[A-Z]{5,}\b/g, (w) => w.toLowerCase()) : s).replace(/[A-Za-z][a-z]+(?![A-Za-z])/g, (w, at: number) => (/^[A-Z][a-z]+$/.test(w) && !PROPER.test(w) && !s.slice(0, at).endsWith("Tata ") && !/[A-Za-z]/.test(s[at - 1] ?? " ") ? w.toLowerCase() : w));

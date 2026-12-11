/**
 * Common medicines sold in Indian pharmacies, built into the app so the list is never empty.
 * Prices are typical MRPs for one pack and only a starting point: the pack in the shop is the
 * truth, and the price is shown for checking before a medicine is added.
 *
 * Line format:  Brand name | generic | pack | typical MRP in ₹ | L = long-term (bought every month)
 * A line starting with # begins a category.
 */
const RAW = `
# Fever & pain
Dolo 650|Paracetamol 650 mg|strip|34
Calpol 500|Paracetamol 500 mg|strip|16
Calpol 650|Paracetamol 650 mg|strip|30
Crocin Advance|Paracetamol 500 mg|strip|22
Crocin 650|Paracetamol 650 mg|strip|34
Calpol 250 Syrup|Paracetamol for children|bottle|50
Combiflam|Ibuprofen + Paracetamol|strip|45
Brufen 400|Ibuprofen 400 mg|strip|20
Zerodol-P|Aceclofenac + Paracetamol|strip|46
Zerodol-SP|Aceclofenac + Paracetamol + Serratiopeptidase|strip|110
Hifenac-P|Aceclofenac + Paracetamol|strip|60
Voveran SR 100|Diclofenac 100 mg|strip|85
Meftal-Spas|Mefenamic acid + Dicyclomine|strip|50
Meftal-P Syrup|Mefenamic acid for children|bottle|45
Saridon|Propyphenazone + Paracetamol + Caffeine|strip|45
Disprin|Aspirin 350 mg|strip|11
Nise 100|Nimesulide 100 mg|strip|50
Ultracet|Tramadol + Paracetamol|strip|190
Etoshine 90|Etoricoxib 90 mg|strip|190
Volini Gel 30g|Diclofenac gel|tube|130
Moov Cream 50g|Pain relief cream|tube|175

# Antibiotics & infection
Augmentin 625 Duo|Amoxicillin + Clavulanic acid|strip|224
Moxikind-CV 625|Amoxicillin + Clavulanic acid|strip|200
Clavam 625|Amoxicillin + Clavulanic acid|strip|200
Mox 500|Amoxicillin 500 mg|strip|90
Azithral 500|Azithromycin 500 mg|strip|120
Azee 500|Azithromycin 500 mg|strip|120
Taxim-O 200|Cefixime 200 mg|strip|109
Zifi 200|Cefixime 200 mg|strip|105
Ciplox 500|Ciprofloxacin 500 mg|strip|33
Norflox-TZ|Norfloxacin + Tinidazole|strip|100
Oflox 200|Ofloxacin 200 mg|strip|70
O2|Ofloxacin + Ornidazole|strip|115
Levoflox 500|Levofloxacin 500 mg|strip|90
Doxy-1 L-DR Forte|Doxycycline + Lactic acid bacillus|strip|120
Metrogyl 400|Metronidazole 400 mg|strip|25
Forcan 150|Fluconazole 150 mg|strip|20
Zentel 400|Albendazole 400 mg|strip|25

# Acidity & stomach
Pan 40|Pantoprazole 40 mg|strip|160
Pan-D|Pantoprazole + Domperidone|strip|199
Pantocid 40|Pantoprazole 40 mg|strip|165
Pantocid-DSR|Pantoprazole + Domperidone|strip|230
Omez 20|Omeprazole 20 mg|strip|60
Omez-D|Omeprazole + Domperidone|strip|120
Razo 20|Rabeprazole 20 mg|strip|150
Razo-D|Rabeprazole + Domperidone|strip|230
Nexpro 40|Esomeprazole 40 mg|strip|180
Rantac 150|Ranitidine 150 mg|strip|45
Digene Gel 200ml|Antacid|bottle|150
Gelusil MPS 200ml|Antacid|bottle|110
Eno Fruit Salt 5g|Antacid sachet|piece|10
Ondem 4|Ondansetron 4 mg|strip|50
Emeset 4|Ondansetron 4 mg|strip|55
Domstal 10|Domperidone 10 mg|strip|35
Cyclopam|Dicyclomine + Paracetamol|strip|45
Drotin DS|Drotaverine 80 mg|strip|80
Unienzyme|Digestive enzyme|strip|50
Pudin Hara Pearls|Mint oil|strip|25
Electral 21.8g|ORS powder|piece|22
Redotil 100|Racecadotril 100 mg|strip|140
Eldoper|Loperamide 2 mg|strip|30
Sporlac DS|Lactic acid bacillus|strip|50
Econorm 250mg|Saccharomyces boulardii sachet|piece|40
Liv 52|Liver tonic (Himalaya)|bottle|175
Udiliv 300|Ursodeoxycholic acid 300 mg|strip|350
Cremaffin Plus 225ml|Laxative|bottle|230
Duphalac 200ml|Lactulose|bottle|250
Sat-Isabgol 100g|Psyllium husk|box|150
Dulcolax 5mg|Bisacodyl 5 mg|strip|12

# Cold, cough & allergy
Cetzine 10|Cetirizine 10 mg|strip|21
Okacet 10|Cetirizine 10 mg|strip|18
Levocet 5|Levocetirizine 5 mg|strip|30
Allegra 120|Fexofenadine 120 mg|strip|220
Allegra 180|Fexofenadine 180 mg|strip|260
Montair-LC|Montelukast + Levocetirizine|strip|200
Montek-LC|Montelukast + Levocetirizine|strip|180
Avil 25|Pheniramine 25 mg|strip|8
Sinarest|Paracetamol + Phenylephrine + Chlorpheniramine|strip|65
Cheston Cold|Cetirizine + Paracetamol + Phenylephrine|strip|45
Vicks Action 500|Paracetamol + Phenylephrine + Caffeine|strip|45
Benadryl Syrup 150ml|Diphenhydramine cough syrup|bottle|130
Ascoril LS Syrup 100ml|Ambroxol + Levosalbutamol + Guaifenesin|bottle|125
Grilinctus Syrup 100ml|Cough syrup|bottle|125
Alex Syrup 100ml|Cough syrup|bottle|120
Honitus Syrup 100ml|Herbal cough syrup (Dabur)|bottle|115
Strepsils|Throat lozenges|strip|40
Otrivin Nasal Drops|Xylometazoline|bottle|115
Vicks VapoRub 25ml|Balm|piece|105

# Asthma
Asthalin Inhaler|Salbutamol|piece|150|L
Budecort 200 Inhaler|Budesonide|piece|450|L
Foracort 200 Inhaler|Formoterol + Budesonide|piece|600|L
Montair 10|Montelukast 10 mg|strip|250|L
Deriphyllin Retard 150|Etofylline + Theophylline|strip|30|L

# Diabetes
Glycomet 500|Metformin 500 mg|strip|30|L
Glycomet SR 500|Metformin SR 500 mg|strip|40|L
Glyciphage 500|Metformin 500 mg|strip|25|L
Glycomet GP 1|Glimepiride 1 mg + Metformin|strip|115|L
Glycomet GP 2|Glimepiride 2 mg + Metformin|strip|165|L
Gemer 1|Glimepiride 1 mg + Metformin|strip|100|L
Amaryl M 1|Glimepiride 1 mg + Metformin|strip|230|L
Janumet 50/500|Sitagliptin + Metformin|strip|420|L
Galvus Met 50/500|Vildagliptin + Metformin|strip|350|L
Teneza 20|Teneligliptin 20 mg|strip|140|L
Forxiga 10|Dapagliflozin 10 mg|strip|550|L
Jardiance 10|Empagliflozin 10 mg|strip|550|L
Volix 0.3|Voglibose 0.3 mg|strip|120|L
Huminsulin 30/70 Vial|Insulin|piece|170|L
Mixtard 30 Vial|Insulin|piece|170|L
Accu-Chek Active Strips 50|Glucometer strips|box|1100|L

# BP & heart
Telma 40|Telmisartan 40 mg|strip|215|L
Telma-H|Telmisartan + Hydrochlorothiazide|strip|230|L
Telma-AM|Telmisartan + Amlodipine|strip|240|L
Telmikind 40|Telmisartan 40 mg|strip|80|L
Amlong 5|Amlodipine 5 mg|strip|50|L
Losar 50|Losartan 50 mg|strip|50|L
Olmezest 20|Olmesartan 20 mg|strip|110|L
Cilacar 10|Cilnidipine 10 mg|strip|140|L
Met XL 25|Metoprolol 25 mg|strip|80|L
Concor 5|Bisoprolol 5 mg|strip|100|L
Cardivas 6.25|Carvedilol 6.25 mg|strip|60|L
Ecosprin 75|Aspirin 75 mg|strip|5|L
Ecosprin AV 75|Aspirin + Atorvastatin|strip|50|L
Clopitab 75|Clopidogrel 75 mg|strip|100|L
Atorva 10|Atorvastatin 10 mg|strip|108|L
Atorva 20|Atorvastatin 20 mg|strip|190|L
Rosuvas 10|Rosuvastatin 10 mg|strip|230|L
Sorbitrate 5|Isosorbide dinitrate 5 mg|strip|10|L
Lasix 40|Furosemide 40 mg|strip|15|L
Dytor 10|Torsemide 10 mg|strip|70|L
Aldactone 25|Spironolactone 25 mg|strip|30|L

# Thyroid
Thyronorm 25|Levothyroxine 25 mcg|bottle|160|L
Thyronorm 50|Levothyroxine 50 mcg|bottle|180|L
Thyronorm 75|Levothyroxine 75 mcg|bottle|200|L
Thyronorm 100|Levothyroxine 100 mcg|bottle|210|L
Eltroxin 50|Levothyroxine 50 mcg|bottle|180|L
Neomercazole 5|Carbimazole 5 mg|strip|115|L

# Other long-term
Levipil 500|Levetiracetam 500 mg|strip|160|L
Eptoin 100|Phenytoin 100 mg|strip|30|L
Zyloric 100|Allopurinol 100 mg|strip|20|L
Febuget 40|Febuxostat 40 mg|strip|130|L
Urimax 0.4|Tamsulosin 0.4 mg|strip|300|L
Cital Syrup|Disodium hydrogen citrate|bottle|120
Cystone|Kidney stone tablets (Himalaya)|bottle|160

# Vitamins & tonics
Shelcal 500|Calcium + Vitamin D3|strip|120
Becosules|B-complex + Vitamin C|strip|50
Neurobion Forte|Vitamin B1, B6, B12|strip|40
Methylcobal 500|Methylcobalamin 500 mcg|strip|115
Zincovit|Multivitamin + Zinc|strip|110
Supradyn|Multivitamin|strip|60
Revital H|Multivitamin + Ginseng|bottle|340
Uprise-D3 60K|Vitamin D3 60,000 IU|strip|125
Calcirol Sachet|Vitamin D3 60,000 IU|piece|60
Evion 400|Vitamin E 400 mg|strip|35
Limcee|Vitamin C 500 mg|strip|25
Folvite 5|Folic acid 5 mg|strip|25
Livogen|Iron + Folic acid|strip|60
Orofer XT|Ferrous ascorbate + Folic acid|strip|175
Dexorange Syrup 200ml|Iron tonic|bottle|160
Protinex 250g|Protein powder|box|650
Glucon-D 450g|Glucose powder|box|200

# Skin
Betnovate-N 20g|Betamethasone + Neomycin|tube|45
Candid Cream 20g|Clotrimazole|tube|95
Candid-B 15g|Clotrimazole + Beclomethasone|tube|115
Panderm Plus|Antifungal + steroid cream|tube|125
Itch Guard|Antifungal cream|tube|80
Soframycin 30g|Framycetin|tube|75
Betadine Ointment 20g|Povidone-iodine|tube|130
T-Bact 5g|Mupirocin|tube|190
Burnol 20g|Burn cream|tube|75
Boroline 20g|Antiseptic cream|tube|45
Permite 5% 30g|Permethrin (scabies)|tube|175
Lacto Calamine 120ml|Calamine lotion|bottle|150

# Eye & ear
Ciplox Eye/Ear Drops|Ciprofloxacin drops|bottle|20
Moxicip Eye Drops|Moxifloxacin drops|bottle|75
Refresh Tears 10ml|Lubricant eye drops|bottle|140
Itone Eye Drops|Herbal eye drops|bottle|50
Waxsol Ear Drops|Ear wax softener|bottle|110

# Women's health
Primolut-N|Norethisterone 5 mg|strip|110
i-pill|Levonorgestrel (emergency pill)|piece|110
Ovral-L|Oral contraceptive|box|60
Prega News|Pregnancy test kit|piece|60

# First aid & general
Dettol Antiseptic 125ml|Antiseptic liquid|bottle|75
Savlon 100ml|Antiseptic liquid|bottle|60
Hansaplast Washproof 20|Bandage strips|box|40
Cotton Roll 50g|Absorbent cotton|piece|40
Crepe Bandage 10cm|Bandage|piece|110
Digital Thermometer|Thermometer|piece|150
Manforce 10|Condoms|box|100
`;

export interface CatalogItem {
  name: string;
  generic: string;
  category: string;
  unit: string;
  /** Typical MRP for one pack, to be checked against the pack. */
  mrp: number;
  chronic: boolean;
}

function parse(raw: string): CatalogItem[] {
  const out: CatalogItem[] = [];
  let category = '';
  for (const line of raw.split('\n').map((l) => l.trim())) {
    if (!line) continue;
    if (line.startsWith('#')) {
      category = line.slice(1).trim();
      continue;
    }
    const [name, generic, unit, mrp, flag] = line.split('|').map((p) => p.trim());
    out.push({ name, generic, category, unit, mrp: Number(mrp), chronic: flag === 'L' });
  }
  return out;
}

export const CATALOG: CatalogItem[] = parse(RAW);

export const CATEGORIES: string[] = [...new Set(CATALOG.map((c) => c.category))];

/** "Pan-D", "pan d" and "PAN D" all become "pand". */
export const normName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

const byNorm = new Map(CATALOG.map((c) => [normName(c.name), c]));

/** The catalog entry for a medicine name, if it is one of the common medicines. */
export const catalogFor = (name: string): CatalogItem | undefined => byNorm.get(normName(name));

/**
 * Search by brand or generic name. Brand names that start with the text come first, then
 * brand names that contain it, then generic-name matches (so "paracetamol" finds Dolo and Calpol).
 */
export function searchCatalog(query: string, category: string | null = null): CatalogItem[] {
  const pool = category ? CATALOG.filter((c) => c.category === category) : CATALOG;
  const q = query.trim().toLowerCase();
  const byName = (a: CatalogItem, b: CatalogItem) => a.name.localeCompare(b.name);
  if (!q) return [...pool].sort(byName);
  const qn = normName(q);
  const starts: CatalogItem[] = [];
  const contains: CatalogItem[] = [];
  const generic: CatalogItem[] = [];
  for (const c of pool) {
    const n = normName(c.name);
    if (qn && n.startsWith(qn)) starts.push(c);
    else if (qn && n.includes(qn)) contains.push(c);
    else if (c.generic.toLowerCase().includes(q)) generic.push(c);
  }
  return [...starts.sort(byName), ...contains.sort(byName), ...generic.sort(byName)];
}

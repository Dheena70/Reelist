// All 28 Indian States + 8 Union Territories (36 total) and Pan-India Active Cinema Directory

export const ALL_INDIAN_STATES_AND_UTS = [
  // 28 States
  { id: 'ap', name: 'Andhra Pradesh', type: 'state', preferredLanguages: ['te', 'hi', 'ta', 'en'] },
  { id: 'ar', name: 'Arunachal Pradesh', type: 'state', preferredLanguages: ['hi', 'en'] },
  { id: 'as', name: 'Assam', type: 'state', preferredLanguages: ['hi', 'bn', 'en'] },
  { id: 'br', name: 'Bihar', type: 'state', preferredLanguages: ['hi', 'en'] },
  { id: 'cg', name: 'Chhattisgarh', type: 'state', preferredLanguages: ['hi', 'en'] },
  { id: 'ga', name: 'Goa', type: 'state', preferredLanguages: ['hi', 'en', 'mr'] },
  { id: 'gj', name: 'Gujarat', type: 'state', preferredLanguages: ['gu', 'hi', 'en'] },
  { id: 'hr', name: 'Haryana', type: 'state', preferredLanguages: ['hi', 'pa', 'en'] },
  { id: 'hp', name: 'Himachal Pradesh', type: 'state', preferredLanguages: ['hi', 'pa', 'en'] },
  { id: 'jh', name: 'Jharkhand', type: 'state', preferredLanguages: ['hi', 'bn', 'en'] },
  { id: 'ka', name: 'Karnataka', type: 'state', preferredLanguages: ['kn', 'en', 'hi', 'ta', 'te'] },
  { id: 'kl', name: 'Kerala', type: 'state', preferredLanguages: ['ml', 'ta', 'en', 'hi'] },
  { id: 'mp', name: 'Madhya Pradesh', type: 'state', preferredLanguages: ['hi', 'en'] },
  { id: 'mh', name: 'Maharashtra', type: 'state', preferredLanguages: ['hi', 'mr', 'en', 'ta'] },
  { id: 'mn', name: 'Manipur', type: 'state', preferredLanguages: ['hi', 'en'] },
  { id: 'ml', name: 'Meghalaya', type: 'state', preferredLanguages: ['hi', 'en'] },
  { id: 'mz', name: 'Mizoram', type: 'state', preferredLanguages: ['hi', 'en'] },
  { id: 'nl', name: 'Nagaland', type: 'state', preferredLanguages: ['hi', 'en'] },
  { id: 'od', name: 'Odisha', type: 'state', preferredLanguages: ['or', 'hi', 'te', 'en'] },
  { id: 'pb', name: 'Punjab', type: 'state', preferredLanguages: ['pa', 'hi', 'en'] },
  { id: 'rj', name: 'Rajasthan', type: 'state', preferredLanguages: ['hi', 'en'] },
  { id: 'sk', name: 'Sikkim', type: 'state', preferredLanguages: ['hi', 'en'] },
  { id: 'tn', name: 'Tamil Nadu', type: 'state', preferredLanguages: ['ta', 'te', 'ml', 'hi', 'en'] },
  { id: 'ts', name: 'Telangana', type: 'state', preferredLanguages: ['te', 'hi', 'ta', 'en'] },
  { id: 'tr', name: 'Tripura', type: 'state', preferredLanguages: ['bn', 'hi', 'en'] },
  { id: 'up', name: 'Uttar Pradesh', type: 'state', preferredLanguages: ['hi', 'en'] },
  { id: 'uk', name: 'Uttarakhand', type: 'state', preferredLanguages: ['hi', 'en'] },
  { id: 'wb', name: 'West Bengal', type: 'state', preferredLanguages: ['bn', 'hi', 'en'] },

  // 8 Union Territories
  { id: 'an', name: 'Andaman & Nicobar Islands', type: 'ut', preferredLanguages: ['hi', 'ta', 'bn', 'en'] },
  { id: 'ch', name: 'Chandigarh', type: 'ut', preferredLanguages: ['hi', 'pa', 'en'] },
  { id: 'dn', name: 'Dadra & Nagar Haveli and Daman & Diu', type: 'ut', preferredLanguages: ['gu', 'hi', 'en'] },
  { id: 'dl', name: 'Delhi-NCR', type: 'ut', preferredLanguages: ['hi', 'en', 'pa'] },
  { id: 'jk', name: 'Jammu & Kashmir', type: 'ut', preferredLanguages: ['hi', 'ur', 'en'] },
  { id: 'la', name: 'Ladakh', type: 'ut', preferredLanguages: ['hi', 'en'] },
  { id: 'ld', name: 'Lakshadweep', type: 'ut', preferredLanguages: ['ml', 'hi', 'en'] },
  { id: 'py', name: 'Puducherry', type: 'ut', preferredLanguages: ['ta', 'ml', 'te', 'en'] },
];

export const INDIA_CITY_THEATERS = {
  // Andhra Pradesh
  visakhapatnam: [
    { id: 'vizag-th-1', name: 'INOX CMR Central', shortName: 'INOX Maddilapalem', location: 'CMR Central Mall, Maddilapalem, Visakhapatnam', format: '4K Laser • Dolby Atmos' },
    { id: 'vizag-th-2', name: 'Jagadamba 70mm 4K', shortName: 'Jagadamba Vizag', location: 'Jagadamba Junction, Visakhapatnam', format: '4K Projection • Dolby Atmos' },
    { id: 'vizag-th-3', name: 'PVR Chitralaya Mall', shortName: 'PVR Suryabagh', location: 'Suryabagh, Visakhapatnam', format: '4K RGB Laser • Dolby 7.1' },
    { id: 'vizag-th-4', name: 'Cinepolis DSR Mall', shortName: 'Cinepolis Vizag', location: 'Gajuwaka Main Rd, Visakhapatnam', format: '4K Digital • Dolby Atmos' },
  ],
  vijayawada: [
    { id: 'vja-th-1', name: 'Cinepolis PVP Square', shortName: 'Cinepolis PVP', location: 'MG Road, Labbipet, Vijayawada', format: '4K Laser • Dolby Atmos' },
    { id: 'vja-th-2', name: 'PVR Ripples Mall', shortName: 'PVR Vijayawada', location: 'MG Road, Benz Circle, Vijayawada', format: '4K Projection • Dolby 7.1' },
    { id: 'vja-th-3', name: 'Capital Cinemas Trendset Mall', shortName: 'Capital Trendset', location: 'Benz Circle, Vijayawada', format: '6-Screen Multiplex • Atmos' },
  ],
  tirupati: [
    { id: 'tpt-th-1', name: 'PVR SV Cine Square', shortName: 'PVR Tirupati', location: 'Air Bypass Rd, Tirupati', format: '4K Laser • Dolby Atmos' },
    { id: 'tpt-th-2', name: 'Sandhya 4K Theatre', shortName: 'Sandhya Tirupati', location: 'TK Street, Tirupati', format: '4K Dolby Atmos' },
  ],
  // Arunachal Pradesh
  itanagar: [
    { id: 'ita-th-1', name: 'Higyo Multiplex', shortName: 'Higyo Itanagar', location: 'Itanagar Capital Complex, Arunachal Pradesh', format: '2K Digital • Dolby Surround' },
    { id: 'ita-th-2', name: 'Gold Cinema Naharlagun', shortName: 'Gold Cinema', location: 'NH-415, Naharlagun, Itanagar', format: '2K Projection • Digital Sound' },
  ],
  // Assam
  guwahati: [
    { id: 'ghy-th-1', name: 'PVR City Centre Mall', shortName: 'PVR GS Road', location: 'GS Road, Christian Basti, Guwahati', format: '4K Laser • Dolby Atmos' },
    { id: 'ghy-th-2', name: 'INOX NCS Square', shortName: 'INOX Adabari', location: 'Adabari, Guwahati', format: '4K Projection • Dolby 7.1' },
    { id: 'ghy-th-3', name: 'Cinepolis Central Mall', shortName: 'Cinepolis Guwahati', location: 'Christian Basti, Guwahati', format: '4K 3D • Dolby Atmos' },
    { id: 'ghy-th-4', name: 'Anuradha Cineplex', shortName: 'Anuradha Guwahati', location: 'Bamunimaidam, Guwahati', format: '4K Dolby Digital' },
  ],
  dibrugarh: [
    { id: 'dib-th-1', name: 'Galleria Cinema Junction Mall', shortName: 'Galleria Dibrugarh', location: 'Junction Mall, Mancotta Rd, Dibrugarh', format: '2K 3D • Dolby Digital' },
  ],
  // Bihar
  patna: [
    { id: 'pat-th-1', name: 'Cinepolis P&M Mall', shortName: 'Cinepolis Patliputra', location: 'Patliputra Colony, Patna', format: '4K 3D • Dolby Atmos' },
    { id: 'pat-th-2', name: 'PVR Regent Patna', shortName: 'PVR Regent', location: 'Gandhi Maidan Rd, Patna', format: '4K Laser • Dolby 7.1' },
    { id: 'pat-th-3', name: 'Mona Cinema 4K', shortName: 'Mona Cinema', location: 'East Gandhi Maidan, Patna', format: '4K Projection • Dolby Atmos' },
  ],
  // Chhattisgarh
  raipur: [
    { id: 'rpr-th-1', name: 'PVR Magneto Mall', shortName: 'PVR Raipur', location: 'GE Road, Labhandih, Raipur', format: '4K Laser • Dolby Atmos' },
    { id: 'rpr-th-2', name: 'INOX City Centre Mall', shortName: 'INOX Pandri', location: 'Pandri, Raipur', format: '4K Projection • Dolby 7.1' },
    { id: 'rpr-th-3', name: 'Miraj Cinemas Ambuja Mall', shortName: 'Miraj Raipur', location: 'Vidhan Sabha Rd, Raipur', format: '2K 3D • Dolby Atmos' },
  ],
  // Goa
  panaji: [
    { id: 'goa-th-1', name: 'INOX Panjim (Maquinez Palace)', shortName: 'INOX Panaji', location: 'Dayanand Bandodkar Marg, Panaji, Goa', format: 'IFFI Flagship • 4K Laser Atmos' },
    { id: 'goa-th-2', name: 'INOX Mall De Goa', shortName: 'INOX Porvorim', location: 'Alto Porvorim, Panaji', format: '4K 3D • Dolby Atmos' },
  ],
  margao: [
    { id: 'mao-th-1', name: 'INOX Osia Commercial Arcade', shortName: 'INOX Margao', location: 'SGPDA Market, Margao, Goa', format: '4K Projection • Dolby 7.1' },
  ],
  // Gujarat
  ahmedabad: [
    { id: 'amd-th-1', name: 'PVR Acropolis Mall', shortName: 'PVR SG Highway', location: 'Thaltej Cross Rd, S.G. Highway, Ahmedabad', format: '4DX • 4K Laser Atmos' },
    { id: 'amd-th-2', name: 'Cinepolis AlphaOne Mall', shortName: 'Cinepolis Vastrapur', location: 'Vastrapur Lake, Ahmedabad', format: 'IMAX • 4K RGB Laser' },
    { id: 'amd-th-3', name: 'Sunset Drive-In Cinema', shortName: 'Drive-In Memnagar', location: 'Drive-In Rd, Thaltej, Ahmedabad', format: 'Open-Air Screen • Digital' },
  ],
  surat: [
    { id: 'srt-th-1', name: 'INOX VR Surat', shortName: 'INOX Dumas Rd', location: 'Dumas Rd, Magdalla, Surat', format: 'IMAX Laser • 4DX • Atmos' },
    { id: 'srt-th-2', name: 'PVR RahulRaj Mall', shortName: 'PVR Piplod', location: 'Dumas Rd, Piplod, Surat', format: '4K Laser • Dolby 7.1' },
  ],
  // Haryana
  gurugram: [
    { id: 'ggn-th-1', name: 'PVR Ambience Mall IMAX', shortName: 'PVR Ambience', location: 'NH-8, Ambience Island, Gurugram', format: 'IMAX with Laser • Director\'s Cut' },
    { id: 'ggn-th-2', name: 'INOX Airia Mall', shortName: 'INOX Sector 68', location: 'Sohna Rd, Sector 68, Gurugram', format: 'INSIGNIA • 4K Atmos' },
  ],
  faridabad: [
    { id: 'fbd-th-1', name: 'PVR Crown Interiorz Mall', shortName: 'PVR Mathura Rd', location: 'Sector 35, Faridabad', format: '4K Laser • Dolby 7.1' },
    { id: 'fbd-th-2', name: 'INOX EF3 Mall', shortName: 'INOX Sector 20A', location: 'Mathura Rd, Sector 20A, Faridabad', format: '4K Projection • Atmos' },
  ],
  // Himachal Pradesh
  shimla: [
    { id: 'sml-th-1', name: 'Ritz Cineplex', shortName: 'Ritz The Ridge', location: 'The Ridge, Shimla', format: '2K Digital • Dolby Surround' },
    { id: 'sml-th-2', name: 'Shahi Theatre', shortName: 'Shahi Mall Rd', location: 'Mall Road, Shimla', format: '2K Digital Projection' },
  ],
  dharamshala: [
    { id: 'dhm-th-1', name: 'Gold Cinema Dharamshala', shortName: 'Gold Maximus', location: 'Maximus Mall, Kotwali Bazar, Dharamshala', format: '2K 3D • Dolby 7.1' },
  ],
  // Jharkhand
  ranchi: [
    { id: 'rnc-th-1', name: 'PVR Nucleus Mall', shortName: 'PVR Lalpur', location: 'Circular Rd, Lalpur, Ranchi', format: '4K RGB Laser • Dolby Atmos' },
    { id: 'rnc-th-2', name: 'JD High Street Sujata Cinema', shortName: 'Sujata Cinema', location: 'Main Rd, Ranchi', format: '4K Digital • Dolby 7.1' },
  ],
  jamshedpur: [
    { id: 'jhs-th-1', name: 'PVR P&M Hi-Tech City Centre', shortName: 'PVR Bistupur', location: 'Bistupur, Jamshedpur', format: '4K Laser • Dolby Atmos' },
    { id: 'jhs-th-2', name: 'Payal Cinema Hall', shortName: 'Payal Mango', location: 'Mango Chowk, Jamshedpur', format: '2K Digital' },
  ],
  // Karnataka (beyond existing bengaluru)
  mysuru: [
    { id: 'mys-th-1', name: 'PVR Garuda Mall Mysuru', shortName: 'PVR KR Circle', location: 'Albert Victor Rd, Mysuru', format: '4K Laser • Dolby Atmos' },
    { id: 'mys-th-2', name: 'DRC Cinemas BM Habitat Mall', shortName: 'DRC Mysuru', location: 'Jayalakshmipuram, Mysuru', format: '4K 3D • Dolby Atmos' },
    { id: 'mys-th-3', name: 'INOX Mall of Mysore', shortName: 'INOX Nazarbad', location: 'Indira Nagar, Nazarbad, Mysuru', format: '4K Projection • Dolby 7.1' },
  ],
  mangaluru: [
    { id: 'mgl-th-1', name: 'PVR Forum Fiza Mall', shortName: 'PVR Pandeshwar', location: 'Pandeshwar Rd, Mangaluru', format: '4K Laser • Dolby Atmos' },
    { id: 'mgl-th-2', name: 'Cinepolis City Centre Mall', shortName: 'Cinepolis KS Rao Rd', location: 'K.S. Rao Rd, Hampankatta, Mangaluru', format: 'IMAX • 4K Dolby 7.1' },
  ],
  // Kerala (beyond existing kochi)
  thiruvananthapuram: [
    { id: 'tvm-th-1', name: 'PVR Lulu Mall Thiruvananthapuram', shortName: 'PVR Lulu TVM', location: 'Akkulam NH Bypass, Thiruvananthapuram', format: 'IMAX with Laser • 4DX • LUXE' },
    { id: 'tvm-th-2', name: 'Aries Plex SL Cinemas', shortName: 'Aries Plex 4K', location: 'Thampanoor, Thiruvananthapuram', format: 'Audi 1 Double 4K • 64-Ch Atmos' },
    { id: 'tvm-th-3', name: 'Kairali Sree Nila Theatre', shortName: 'Kairali Sree', location: 'Statue, Thiruvananthapuram', format: '4K RGB Laser • Atmos' },
  ],
  kozhikode: [
    { id: 'ccj-th-1', name: 'Cinepolis HiLITE Mall', shortName: 'Cinepolis Calicut', location: 'HiLITE Mall, Palazhi, Kozhikode', format: '4K Laser • Dolby Atmos' },
    { id: 'ccj-th-2', name: 'Apsara Theatre 4K', shortName: 'Apsara Calicut', location: 'Link Rd, Kozhikode', format: '4K Dolby Atmos' },
  ],
  // Madhya Pradesh
  indore: [
    { id: 'idr-th-1', name: 'PVR Treasure Island Mall', shortName: 'PVR TI Indore', location: 'MG Road, South Tukoganj, Indore', format: '4K Laser • Dolby Atmos' },
    { id: 'idr-th-2', name: 'INOX C21 Mall', shortName: 'INOX Vijay Nagar', location: 'AB Road, Vijay Nagar, Indore', format: 'INSIGNIA • 4K Atmos' },
  ],
  bhopal: [
    { id: 'bpl-th-1', name: 'Cinepolis DB City Mall', shortName: 'Cinepolis Bhopal', location: 'Maharana Pratap Nagar, Bhopal', format: '4K 3D • Dolby Atmos' },
    { id: 'bpl-th-2', name: 'PVR Aura Mall', shortName: 'PVR Gulmohar', location: 'Trilanga, Gulmohar, Bhopal', format: '4K Projection • Dolby 7.1' },
  ],
  // Manipur
  imphal: [
    { id: 'imp-th-1', name: 'MFDC Auditorium Imphal', shortName: 'MFDC Palace Gate', location: 'Palace Compound, Imphal', format: 'Digital Screening • Dolby Audio' },
    { id: 'imp-th-2', name: 'Tantha Digital Cinema', shortName: 'Tantha Imphal', location: 'Thangal Bazar, Imphal', format: '2K Digital Screen' },
  ],
  // Meghalaya
  shillong: [
    { id: 'shl-th-1', name: 'Galleria Anjalee Cinema', shortName: 'Galleria Shillong', location: 'Anjalee Mall, Police Bazar, Shillong', format: '2K 3D • Dolby 7.1' },
    { id: 'shl-th-2', name: 'Bijou Cinema Hall', shortName: 'Bijou Shillong', location: 'Khyndailad, Police Bazar, Shillong', format: '2K Digital Screen' },
  ],
  // Mizoram
  aizawl: [
    { id: 'ajl-th-1', name: 'Aizawl Digital Cineplex', shortName: 'Cineplex Zarkawt', location: 'Zarkawt Main Rd, Aizawl', format: '2K Digital • Surround' },
  ],
  // Nagaland
  dimapur: [
    { id: 'dmp-th-1', name: 'Hillstar Digital Cinema', shortName: 'Hillstar Dimapur', location: 'Kher Mahal, Dimapur', format: '2K 3D • Dolby Surround' },
  ],
  kohima: [
    { id: 'koh-th-1', name: 'Kohima Plaza Cineplex', shortName: 'Kohima Cineplex', location: 'PR Hill Rd, Kohima', format: '2K Digital Projection' },
  ],
  // Odisha
  bhubaneswar: [
    { id: 'bbi-th-1', name: 'Cinepolis Esplanade One Mall', shortName: 'Cinepolis Rasulgarh', location: 'Rasulgarh Industrial Estate, Bhubaneswar', format: '4K Laser • Dolby Atmos' },
    { id: 'bbi-th-2', name: 'INOX DN Regalia Mall', shortName: 'INOX Patrapada', location: 'Kalinga Vihar, Bhubaneswar', format: 'INSIGNIA • 4K Atmos' },
    { id: 'bbi-th-3', name: 'Maharaja Picture Palace', shortName: 'Maharaja BJB Nagar', location: 'BJB Nagar, Bhubaneswar', format: '4K Dolby 7.1' },
  ],
  cuttack: [
    { id: 'ctc-th-1', name: 'INOX SGBL Square', shortName: 'INOX Cuttack', location: 'Badambadi, Cuttack', format: '4K Projection • Atmos' },
  ],
  // Punjab
  ludhiana: [
    { id: 'ldh-th-1', name: 'PVR Silver Arc Mall', shortName: 'PVR Ferozepur Rd', location: 'Ferozepur Rd, Gurdev Nagar, Ludhiana', format: '4K Laser • Dolby Atmos' },
    { id: 'ldh-th-2', name: 'PVR Pavilion Mall', shortName: 'PVR Kailash Chowk', location: 'Fountain Chowk, Ludhiana', format: '4K 3D • Dolby 7.1' },
  ],
  amritsar: [
    { id: 'atq-th-1', name: 'INOX Mall of Amritsar', shortName: 'INOX GT Road', location: 'GT Road, Amritsar', format: 'INSIGNIA • 4K Laser Atmos' },
    { id: 'atq-th-2', name: 'PVR SCT Mall', shortName: 'PVR Ranjit Ave', location: 'Ranjit Avenue, Amritsar', format: '4K Digital • Dolby 7.1' },
  ],
  // Rajasthan
  jaipur: [
    { id: 'jai-th-1', name: 'Raj Mandir Cinema', shortName: 'Raj Mandir MI Rd', location: 'Bhagwan Das Rd, Panch Batti, Jaipur', format: 'Heritage Single Screen • 4K Dolby' },
    { id: 'jai-th-2', name: 'Cinepolis World Trade Park', shortName: 'Cinepolis WTP', location: 'JLN Marg, Malviya Nagar, Jaipur', format: '4K 3D • Dolby Atmos' },
    { id: 'jai-th-3', name: 'INOX GT Central', shortName: 'INOX Malviya Nagar', location: 'Gaurav Tower Marg, Jaipur', format: '4K Laser • Dolby 7.1' },
  ],
  udaipur: [
    { id: 'udr-th-1', name: 'PVR Celebration Mall', shortName: 'PVR Bhuwana', location: 'NH-8 Bhuwana, Udaipur', format: '4K Laser • Dolby Atmos' },
    { id: 'udr-th-2', name: 'INOX Lake City Mall', shortName: 'INOX Ashok Nagar', location: 'Ashok Nagar Main Rd, Udaipur', format: '4K Projection • Dolby 7.1' },
  ],
  // Sikkim
  gangtok: [
    { id: 'gtk-th-1', name: 'Vajra World / Denzong Cinema', shortName: 'Denzong Gangtok', location: 'Lall Bazar / Development Area, Gangtok', format: '2K 3D • Dolby Digital' },
  ],
  // Telangana (beyond existing hyderabad)
  warangal: [
    { id: 'wgl-th-1', name: 'Asian Sridevi Mall Multiplex', shortName: 'Asian Hanamkonda', location: 'Hanamkonda Main Rd, Warangal', format: '4K Laser • Dolby Atmos' },
    { id: 'wgl-th-2', name: 'Gemini 4K Cinemas', shortName: 'Gemini Warangal', location: 'Station Rd, Warangal', format: '4K Projection • Dolby Atmos' },
  ],
  // Tripura
  agartala: [
    { id: 'ixb-th-1', name: 'Roopasi Digital Multiplex', shortName: 'Roopasi Agartala', location: 'Orient Chowmuhani, Agartala', format: '2K 3D • Dolby Surround' },
  ],
  // Uttar Pradesh
  lucknow: [
    { id: 'lko-th-1', name: 'PVR Phoenix Palassio IMAX', shortName: 'PVR Palassio', location: 'Amar Shaheed Path, Gomti Nagar Ext, Lucknow', format: 'IMAX • LUXE • 4K Atmos' },
    { id: 'lko-th-2', name: 'INOX Riverside Mall', shortName: 'INOX Gomti Nagar', location: 'Vipin Khand, Gomti Nagar, Lucknow', format: '4K Laser • Dolby 7.1' },
    { id: 'lko-th-3', name: 'Cinepolis Fun Republic Mall', shortName: 'Cinepolis Lohia Path', location: 'Nehru Enclave, Gomti Nagar, Lucknow', format: '4K Projection • Atmos' },
  ],
  kanpur: [
    { id: 'knp-th-1', name: 'INOX Z Square Mall', shortName: 'INOX Bada Chauraha', location: 'MG Road, Civil Lines, Kanpur', format: '4K Laser • Dolby Atmos' },
    { id: 'knp-th-2', name: 'PVR South X Mall', shortName: 'PVR Kidwai Nagar', location: 'Kidwai Nagar, Kanpur', format: '4K 3D • Dolby 7.1' },
  ],
  // Uttarakhand
  dehradun: [
    { id: 'ded-th-1', name: 'PVR Pacific Mall Dehradun', shortName: 'PVR Rajpur Rd', location: 'Jakhan, Rajpur Rd, Dehradun', format: '4K Laser • Dolby Atmos' },
    { id: 'ded-th-2', name: 'PVR Centrio Mall', shortName: 'PVR Hathibarkala', location: 'Ravindra Nath Tagore Marg, Dehradun', format: 'LUXE • 4K Atmos' },
  ],
  // West Bengal (beyond existing kolkata)
  siliguri: [
    { id: 'ixs-th-1', name: 'INOX Vega Circle Mall', shortName: 'INOX Sevoke Rd', location: 'Sevoke Rd, Siliguri', format: '4K 3D • Dolby Atmos' },
    { id: 'ixs-th-2', name: 'Cinepolis Acropolis Mall Siliguri', shortName: 'Cinepolis City Centre', location: 'Matigara, Siliguri', format: '4K Projection • Dolby 7.1' },
  ],
  // Union Territories
  'port-blair': [
    { id: 'ixz-th-1', name: 'Anand Paradise Multiplex', shortName: 'Anand Port Blair', location: 'Garacharma, Sri Vijaya Puram (Port Blair)', format: '4K 3D • Dolby Atmos' },
    { id: 'ixz-th-2', name: 'Diviyum Cinema Hall', shortName: 'Diviyum Andaman', location: 'Dollygunj, Sri Vijaya Puram (Port Blair)', format: '2K Digital • Surround' },
  ],
  chandigarh: [
    { id: 'ixc-th-1', name: 'PVR Elante Mall IMAX', shortName: 'PVR Elante', location: 'Industrial Area Phase I, Chandigarh', format: '4DX • P[XL] • 4K Laser Atmos' },
    { id: 'ixc-th-2', name: 'PVR Centra Mall', shortName: 'PVR Centra', location: 'Plot 177D, Industrial Area Phase I, Chandigarh', format: '4K Projection • Dolby 7.1' },
    { id: 'ixc-th-3', name: 'Cinepolis Jagat Mall', shortName: 'Cinepolis Sector 17', location: 'Sector 17A, Chandigarh', format: '4K 3D • Dolby Atmos' },
  ],
  silvassa: [
    { id: 'slv-th-1', name: 'KSS Miniplex Silvassa', shortName: 'KSS Silvassa', location: 'Kilvani Rd, Silvassa, DNH', format: '2K 3D • Dolby Digital' },
  ],
  daman: [
    { id: 'dmn-th-1', name: 'Somnath Multiplex', shortName: 'Somnath Daman', location: 'Somnath Rd, Kachigam, Daman', format: 'Multiplex • 4K Digital Sound' },
    { id: 'dmn-th-2', name: 'Rajhans Multiplex Daman', shortName: 'Rajhans Daman', location: 'Nani Daman, Daman', format: '2K Projection • Dolby 7.1' },
  ],
  diu: [
    { id: 'diu-th-1', name: 'Aradhana Cinema', shortName: 'Aradhana Diu', location: 'Bhavsarwada, Diu', format: 'Single Screen • Digital Projection' },
  ],
  jammu: [
    { id: 'ixj-th-1', name: 'PVR KC Cineplex', shortName: 'PVR BC Road', location: 'BC Road, Rehari Colony, Jammu', format: '4K Laser • Dolby Atmos' },
    { id: 'ixj-th-2', name: 'Wave Cinemas Mall of Jammu', shortName: 'Wave Jammu', location: 'NH-1A Bypass, Jammu', format: '4K 3D • Dolby 7.1' },
  ],
  srinagar: [
    { id: 'sxr-th-1', name: 'INOX Srinagar (Shivpora)', shortName: 'INOX Shivpora', location: 'Sonwar / Shivpora, Srinagar', format: '3-Screen Multiplex • 4K Dolby Atmos' },
  ],
  leh: [
    { id: 'ixl-th-1', name: 'Ladakh Film Society Auditorium', shortName: 'Leh Auditorium', location: 'Sindhu Sanskriti Kendra Rd, Leh', format: 'Digital DCP Screening' },
  ],
  kavaratti: [
    { id: 'kvx-th-1', name: 'Kavaratti Community Cinema Hall', shortName: 'Kavaratti Screen', location: 'Kavaratti Island, Lakshadweep', format: 'Digital Community Auditorium' },
  ],
  puducherry: [
    { id: 'py-th-1', name: 'PVR Providence Mall', shortName: 'PVR Pondicherry', location: '4th & 5th Floor, Providence Mall, Venkatasubba Reddiyar Salai, Puducherry', format: '5-Screen • 4K RGB Laser Atmos' },
    { id: 'py-th-2', name: 'Jeeva Rukmani Cinemas', shortName: 'Jeeva Rukmani', location: 'No. 65, Kamaraj Salai, Opp. Hotel Jayaram, Puducherry', format: 'Twin Screen • 4K RGB Atmos' },
    { id: 'py-th-3', name: 'Shanmuga Cinemas', shortName: 'Shanmuga Puducherry', location: '277, Thiruvalluvar Salai, Iyyanar Nagar, Puducherry', format: 'RGB Laser • Dolby Atmos' },
    { id: 'py-th-4', name: 'Murugaa Theatre', shortName: 'Murugaa Puducherry', location: 'Kamaraj Salai, Ellaipillaichavady, Puducherry', format: 'Christie 4K Laser • DTS' },
    { id: 'py-th-5', name: 'Rathna Theatre', shortName: 'Rathna Puducherry', location: '466, Anna Salai, Opp. Guber Bazaar, MG Road Area, Puducherry', format: '4K Projection • Dolby Atmos' },
    { id: 'py-th-6', name: 'Raja Talkies', shortName: 'Raja Puducherry', location: 'No. 246, Anna Salai, Nehru Street Cutting, Puducherry', format: 'A/C Sony 4K • DTS' },
    { id: 'py-th-7', name: 'Ashok Theatre', shortName: 'Ashok Villianur', location: 'Plot No. 9, 6th Cross, Thillai Nagar, Villianur, Puducherry', format: 'A/C 4K • Dolby Atmos' },
    { id: 'py-th-8', name: 'Ashwin Cinemas', shortName: 'Ashwin Sedarapet', location: 'RS No. 50/2, Pondy-Mailam Main Rd, Sedarapet, Puducherry', format: 'RGB Laser • Dolby Atmos' },
    { id: 'py-th-9', name: 'Balaji Theatre', shortName: 'Balaji Puducherry', location: '118, Brindavanam, Kamaraj Salai, Puducherry', format: '70MM Projection' },
    { id: 'py-th-10', name: 'Divya Theatre', shortName: 'Divya Karikalapakkam', location: 'Madukarai Rd, Karikalapakkam, Puducherry', format: 'A/C 4K RGB Laser' },
  ],
  karaikal: [
    { id: 'kkl-th-1', name: 'LA Cinema: Shamina, Karaikal', shortName: 'LA Cinema Shamina', location: 'NH 45A, Viola Garden, Nehrunagar, Karaikal, Puducherry', format: 'Multiplex • Digital 4K • Dolby Atmos' },
  ],
  yanam: [
    { id: 'ynm-th-1', name: 'Sri Satya Theatre 2K A/C DTS', shortName: 'Sri Satya Yanam', location: 'Neelapalli Rd, Yanam, Puducherry', format: '2K A/C • DTS' },
    { id: 'ynm-th-2', name: 'Sri Padma Veereswara Complex', shortName: 'Sri Padma Yanam', location: 'Near Fire Station, Yanam, Puducherry', format: '2K Digital Projection' },
  ],
};

export const INDIA_CITIES = [
  { id: 'visakhapatnam', stateId: 'ap', name: 'Visakhapatnam', tamilName: 'விசாகப்பட்டினம்', region: 'South', theatersCount: INDIA_CITY_THEATERS.visakhapatnam.length },
  { id: 'vijayawada', stateId: 'ap', name: 'Vijayawada', tamilName: 'விஜயவாடா', region: 'South', theatersCount: INDIA_CITY_THEATERS.vijayawada.length },
  { id: 'tirupati', stateId: 'ap', name: 'Tirupati', tamilName: 'திருப்பதி', region: 'South', theatersCount: INDIA_CITY_THEATERS.tirupati.length },
  { id: 'itanagar', stateId: 'ar', name: 'Itanagar', tamilName: 'இட்டாநகர்', region: 'Northeast', theatersCount: INDIA_CITY_THEATERS.itanagar.length },
  { id: 'guwahati', stateId: 'as', name: 'Guwahati', tamilName: 'குவஹாத்தி', region: 'Northeast', theatersCount: INDIA_CITY_THEATERS.guwahati.length },
  { id: 'dibrugarh', stateId: 'as', name: 'Dibrugarh', tamilName: 'திப்ருகர்', region: 'Northeast', theatersCount: INDIA_CITY_THEATERS.dibrugarh.length },
  { id: 'patna', stateId: 'br', name: 'Patna', tamilName: 'பாட்னா', region: 'East', theatersCount: INDIA_CITY_THEATERS.patna.length },
  { id: 'raipur', stateId: 'cg', name: 'Raipur', tamilName: 'ராய்ப்பூர்', region: 'Central', theatersCount: INDIA_CITY_THEATERS.raipur.length },
  { id: 'panaji', stateId: 'ga', name: 'Panaji', tamilName: 'பனாஜி', region: 'West', theatersCount: INDIA_CITY_THEATERS.panaji.length },
  { id: 'margao', stateId: 'ga', name: 'Margao', tamilName: 'மட்காவ்', region: 'West', theatersCount: INDIA_CITY_THEATERS.margao.length },
  { id: 'ahmedabad', stateId: 'gj', name: 'Ahmedabad', tamilName: 'அகமதாபாத்', region: 'West', theatersCount: INDIA_CITY_THEATERS.ahmedabad.length },
  { id: 'surat', stateId: 'gj', name: 'Surat', tamilName: 'சூரத்', region: 'West', theatersCount: INDIA_CITY_THEATERS.surat.length },
  { id: 'gurugram', stateId: 'hr', name: 'Gurugram', tamilName: 'குருகிராம்', region: 'North', theatersCount: INDIA_CITY_THEATERS.gurugram.length },
  { id: 'faridabad', stateId: 'hr', name: 'Faridabad', tamilName: 'ஃபரிதாபாத்', region: 'North', theatersCount: INDIA_CITY_THEATERS.faridabad.length },
  { id: 'shimla', stateId: 'hp', name: 'Shimla', tamilName: 'சிம்லா', region: 'North', theatersCount: INDIA_CITY_THEATERS.shimla.length },
  { id: 'dharamshala', stateId: 'hp', name: 'Dharamshala', tamilName: 'தர்மசாலா', region: 'North', theatersCount: INDIA_CITY_THEATERS.dharamshala.length },
  { id: 'ranchi', stateId: 'jh', name: 'Ranchi', tamilName: 'ராஞ்சி', region: 'East', theatersCount: INDIA_CITY_THEATERS.ranchi.length },
  { id: 'jamshedpur', stateId: 'jh', name: 'Jamshedpur', tamilName: 'ஜம்ஷெட்பூர்', region: 'East', theatersCount: INDIA_CITY_THEATERS.jamshedpur.length },
  { id: 'bengaluru', stateId: 'ka', name: 'Bengaluru', tamilName: 'பெங்களூரு', region: 'Metro', theatersCount: 4 },
  { id: 'mysuru', stateId: 'ka', name: 'Mysuru', tamilName: 'மைசூரு', region: 'South', theatersCount: INDIA_CITY_THEATERS.mysuru.length },
  { id: 'mangaluru', stateId: 'ka', name: 'Mangaluru', tamilName: 'மங்களூரு', region: 'South', theatersCount: INDIA_CITY_THEATERS.mangaluru.length },
  { id: 'kochi', stateId: 'kl', name: 'Kochi', tamilName: 'கொச்சி', region: 'Metro', theatersCount: 3 },
  { id: 'thiruvananthapuram', stateId: 'kl', name: 'Thiruvananthapuram', tamilName: 'திருவனந்தபுரம்', region: 'South', theatersCount: INDIA_CITY_THEATERS.thiruvananthapuram.length },
  { id: 'kozhikode', stateId: 'kl', name: 'Kozhikode', tamilName: 'கோழிக்கோடு', region: 'South', theatersCount: INDIA_CITY_THEATERS.kozhikode.length },
  { id: 'indore', stateId: 'mp', name: 'Indore', tamilName: 'இந்தூர்', region: 'Central', theatersCount: INDIA_CITY_THEATERS.indore.length },
  { id: 'bhopal', stateId: 'mp', name: 'Bhopal', tamilName: 'போபால்', region: 'Central', theatersCount: INDIA_CITY_THEATERS.bhopal.length },
  { id: 'mumbai', stateId: 'mh', name: 'Mumbai', tamilName: 'மும்பை', region: 'Metro', theatersCount: 4 },
  { id: 'pune', stateId: 'mh', name: 'Pune', tamilName: 'புனே', region: 'Metro', theatersCount: 3 },
  { id: 'imphal', stateId: 'mn', name: 'Imphal', tamilName: 'இம்பால்', region: 'Northeast', theatersCount: INDIA_CITY_THEATERS.imphal.length },
  { id: 'shillong', stateId: 'ml', name: 'Shillong', tamilName: 'ஷில்லாங்', region: 'Northeast', theatersCount: INDIA_CITY_THEATERS.shillong.length },
  { id: 'aizawl', stateId: 'mz', name: 'Aizawl', tamilName: 'ஐசால்', region: 'Northeast', theatersCount: INDIA_CITY_THEATERS.aizawl.length },
  { id: 'dimapur', stateId: 'nl', name: 'Dimapur', tamilName: 'திமாபூர்', region: 'Northeast', theatersCount: INDIA_CITY_THEATERS.dimapur.length },
  { id: 'kohima', stateId: 'nl', name: 'Kohima', tamilName: 'கோஹிமா', region: 'Northeast', theatersCount: INDIA_CITY_THEATERS.kohima.length },
  { id: 'bhubaneswar', stateId: 'od', name: 'Bhubaneswar', tamilName: 'புவனேஸ்வர்', region: 'East', theatersCount: INDIA_CITY_THEATERS.bhubaneswar.length },
  { id: 'cuttack', stateId: 'od', name: 'Cuttack', tamilName: 'கட்டாக்', region: 'East', theatersCount: INDIA_CITY_THEATERS.cuttack.length },
  { id: 'ludhiana', stateId: 'pb', name: 'Ludhiana', tamilName: 'லூதியானா', region: 'North', theatersCount: INDIA_CITY_THEATERS.ludhiana.length },
  { id: 'amritsar', stateId: 'pb', name: 'Amritsar', tamilName: 'அமிர்தசரஸ்', region: 'North', theatersCount: INDIA_CITY_THEATERS.amritsar.length },
  { id: 'jaipur', stateId: 'rj', name: 'Jaipur', tamilName: 'ஜெய்ப்பூர்', region: 'North', theatersCount: INDIA_CITY_THEATERS.jaipur.length },
  { id: 'udaipur', stateId: 'rj', name: 'Udaipur', tamilName: 'உதய்ப்பூர்', region: 'North', theatersCount: INDIA_CITY_THEATERS.udaipur.length },
  { id: 'gangtok', stateId: 'sk', name: 'Gangtok', tamilName: 'காங்டாக்', region: 'Northeast', theatersCount: INDIA_CITY_THEATERS.gangtok.length },
  { id: 'hyderabad', stateId: 'ts', name: 'Hyderabad', tamilName: 'ஹைதராபாத்', region: 'Metro', theatersCount: 4 },
  { id: 'warangal', stateId: 'ts', name: 'Warangal', tamilName: 'வாரங்கல்', region: 'South', theatersCount: INDIA_CITY_THEATERS.warangal.length },
  { id: 'agartala', stateId: 'tr', name: 'Agartala', tamilName: 'அகர்தலா', region: 'Northeast', theatersCount: INDIA_CITY_THEATERS.agartala.length },
  { id: 'lucknow', stateId: 'up', name: 'Lucknow', tamilName: 'லக்னோ', region: 'North', theatersCount: INDIA_CITY_THEATERS.lucknow.length },
  { id: 'kanpur', stateId: 'up', name: 'Kanpur', tamilName: 'கான்பூர்', region: 'North', theatersCount: INDIA_CITY_THEATERS.kanpur.length },
  { id: 'dehradun', stateId: 'uk', name: 'Dehradun', tamilName: 'டேராடூன்', region: 'North', theatersCount: INDIA_CITY_THEATERS.dehradun.length },
  { id: 'kolkata', stateId: 'wb', name: 'Kolkata', tamilName: 'கொல்கத்தா', region: 'Metro', theatersCount: 3 },
  { id: 'siliguri', stateId: 'wb', name: 'Siliguri', tamilName: 'சிலிகுரி', region: 'East', theatersCount: INDIA_CITY_THEATERS.siliguri.length },
  // 8 Union Territories
  { id: 'port-blair', stateId: 'an', name: 'Sri Vijaya Puram (Port Blair)', tamilName: 'போர்ட் பிளேர்', region: 'UT', theatersCount: INDIA_CITY_THEATERS['port-blair'].length },
  { id: 'chandigarh', stateId: 'ch', name: 'Chandigarh', tamilName: 'சண்டிகர்', region: 'UT', theatersCount: INDIA_CITY_THEATERS.chandigarh.length },
  { id: 'silvassa', stateId: 'dn', name: 'Silvassa', tamilName: 'சில்வாசா', region: 'UT', theatersCount: INDIA_CITY_THEATERS.silvassa.length },
  { id: 'daman', stateId: 'dn', name: 'Daman', tamilName: 'தமன்', region: 'UT', theatersCount: INDIA_CITY_THEATERS.daman.length },
  { id: 'diu', stateId: 'dn', name: 'Diu', tamilName: 'தியு', region: 'UT', theatersCount: INDIA_CITY_THEATERS.diu.length },
  { id: 'delhi-ncr', stateId: 'dl', name: 'Delhi-NCR', tamilName: 'டெல்லி', region: 'Metro', theatersCount: 4 },
  { id: 'jammu', stateId: 'jk', name: 'Jammu', tamilName: 'ஜம்மு', region: 'UT', theatersCount: INDIA_CITY_THEATERS.jammu.length },
  { id: 'srinagar', stateId: 'jk', name: 'Srinagar', tamilName: 'ஸ்ரீநகர்', region: 'UT', theatersCount: INDIA_CITY_THEATERS.srinagar.length },
  { id: 'leh', stateId: 'la', name: 'Leh', tamilName: 'லே', region: 'UT', theatersCount: INDIA_CITY_THEATERS.leh.length },
  { id: 'kavaratti', stateId: 'ld', name: 'Kavaratti', tamilName: 'கவரத்தி', region: 'UT', theatersCount: INDIA_CITY_THEATERS.kavaratti.length },
  { id: 'puducherry', stateId: 'py', name: 'Puducherry (Pondicherry)', tamilName: 'புதுச்சேரி', region: 'UT', theatersCount: INDIA_CITY_THEATERS.puducherry.length },
  { id: 'karaikal', stateId: 'py', name: 'Karaikal', tamilName: 'காரைக்கால்', region: 'UT', theatersCount: INDIA_CITY_THEATERS.karaikal.length },
  { id: 'yanam', stateId: 'py', name: 'Yanam', tamilName: 'ஏனம்', region: 'UT', theatersCount: INDIA_CITY_THEATERS.yanam.length },
];

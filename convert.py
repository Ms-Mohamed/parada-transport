import pandas as pd, json, re

df = pd.read_excel('/mnt/user-data/uploads/1782905639784_Parada_Transport__Production__1.xlsx', sheet_name='Sheet1', header=5)
df.columns = ['Matricule','Nom','Section','Categorie','Adresse','PointRamassage','Transport','Telephone','Remarques']
df = df.dropna(how='all').reset_index(drop=True)

def canon_section(s):
    if pd.isna(s): return 'AUTRE'
    s = str(s).strip().upper()
    s = re.sub(r'\s+', ' ', s)
    mapping = {
        'MAGASAN': 'MAGASIN',
    }
    return mapping.get(s, s)

records = []
for i, row in df.iterrows():
    matricule = row['Matricule']
    matricule = '' if pd.isna(matricule) else str(matricule).strip()
    nom = '' if pd.isna(row['Nom']) else str(row['Nom']).strip()
    section = canon_section(row['Section'])
    section_raw = '' if pd.isna(row['Section']) else str(row['Section']).strip()
    categorie = '' if pd.isna(row['Categorie']) else str(row['Categorie']).strip()
    adresse = '' if pd.isna(row['Adresse']) else str(row['Adresse']).strip()
    point = '' if pd.isna(row['PointRamassage']) else str(row['PointRamassage']).strip()
    transport = '' if pd.isna(row['Transport']) else str(row['Transport']).strip()
    tel = '' if pd.isna(row['Telephone']) else str(row['Telephone']).strip()
    remarques = '' if pd.isna(row['Remarques']) else str(row['Remarques']).strip()
    records.append({
        'id': i + 1,
        'matricule': matricule,
        'nom': nom,
        'section': section,
        'sectionRaw': section_raw,
        'categorie': categorie,
        'adresse': adresse,
        'pointRamassage': point,
        'transport': transport,
        'telephone': tel,
        'remarques': remarques,
    })

with open('data/data.json', 'w', encoding='utf-8') as f:
    json.dump(records, f, ensure_ascii=False, indent=2)

sections = sorted(set(r['section'] for r in records))
print('Sections:', sections)
print('Total records:', len(records))

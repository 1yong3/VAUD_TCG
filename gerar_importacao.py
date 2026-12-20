import json

with open("vaudevilla.api/Data/cards.json", encoding="utf-8") as f:
    data = json.load(f)

def sql(value):
    if value is None:
        return "NULL"
    if isinstance(value, bool):
        return "TRUE" if value else "FALSE"
    if isinstance(value, (int, float)):
        return str(value)
    return "'" + str(value).replace("'", "''") + "'"

columns = [
    "Id", "Name", "Description", "Type", "Class", "ClassDisplay",
    "Fame", "Charisma", "Improv", "Technique", "Image",
    "BonusF", "BonusC", "BonusI", "BonusT", "Fx",
    "SabotageCard_Image"
]

rows = []

for card in data["heroes"]:
    rows.append([
        card["id"], card["name"], card.get("description", ""),
        0, card.get("class", ""), card.get("classDisplay", ""),
        card.get("fame", 0), card.get("charisma", 0),
        card.get("improv", 0), card.get("technique", 0),
        card.get("image"), 0, 0, 0, 0, "", None
    ])

for card in data["publics"]:
    rows.append([
        card["id"], card["name"], card.get("description", ""),
        1, "", "", 0, 0, 0, 0, None,
        card.get("f", 0), card.get("c", 0),
        card.get("i", 0), card.get("t", 0), "", None
    ])

for card in data["sabotages"]:
    rows.append([
        card["id"], card["name"], card.get("description", ""),
        2, "", "", 0, 0, 0, 0, None,
        0, 0, 0, 0, card.get("fx", ""),
        card.get("sabotageCard_Image", card.get("image"))
    ])

column_sql = ", ".join(f'"{c}"' for c in columns)

statements = []
for row in rows:
    values = ", ".join(sql(v) for v in row)
    statements.append(
        f"INSERT INTO public.\"Cards\" ({column_sql}) "
        f"VALUES ({values}) "
        f'ON CONFLICT ("Id") DO UPDATE SET ' +
        ", ".join(f'"{c}" = EXCLUDED."{c}"' for c in columns if c != "Id")
        + ";"
    )

output = "BEGIN;\n\n" + "\n".join(statements) + "\n\nCOMMIT;\n"

with open("import_cards_supabase.sql", "w", encoding="utf-8") as f:
    f.write(output)

print(f"Arquivo gerado: import_cards_supabase.sql")
print(f"Total: {len(rows)} cartas")
print(f"Heróis: {len(data['heroes'])}")
print(f"Públicos: {len(data['publics'])}")
print(f"Sabotagens: {len(data['sabotages'])}")

"""Run with python build_pages.py after updating final_data.csv."""
from pathlib import Path

from app import df_all

# Some years contain repeated identical disclosures. Group remaining rows
# by normalized brand, summing store counts and averaging quoted amounts.
records = df_all.drop_duplicates()
records = records[~records["브랜드"].isin(["#ERROR!", "-", "nan", ""])]
counts = ["가맹점수", "신규개점", "폐점수"]
amounts = ["평균매출액", "창업비용합계", "면적당매출액", "면적당인테리어비용"]
summary = records.groupby(["연도", "브랜드"], as_index=False).agg(
    {**dict.fromkeys(counts, "sum"), **dict.fromkeys(amounts, "mean")}
)
summary[counts] = summary[counts].astype(int)
summary[amounts] = summary[amounts] / 10  # 천원 → 만원
summary = summary[["연도", "브랜드", *counts, *amounts]]
payload = summary.to_json(orient="values", force_ascii=False, double_precision=3)
target = Path(__file__).parent / "data.js"
target.parent.mkdir(exist_ok=True)
target.write_text("const coffeeData = " + payload + ";\n", encoding="utf-8")

import { describe, expect, it } from "vitest";
import { BM25, extractJson, rrf, splitSentences, stem, tokenize } from "../index.js";

describe("text utils", () => {
  it("tokenizes, drops stopwords and stems", () => {
    expect(tokenize("The ACH files were rejected on Fridays")).toEqual(["ach", "file", "reject", "friday"]);
    expect(stem("policies")).toBe("policy");
  });

  it("splits sentences on terminal punctuation", () => {
    const s = splitSentences("First I pull the register. Then I run the macro! Does it tie? Usually.");
    expect(s).toHaveLength(4);
  });

  it("keeps accented words whole and folds their accents", () => {
    expect(tokenize("Prévenir l’équipe de sécurité")).toEqual(["prevenir", "equipe", "de", "securite"]);
    expect(tokenize("cœur straße")).toEqual(["coeur", "strasse"]);
    // Same word typed with composed or combining accents.
    expect(tokenize("relev\u00e9")).toEqual(tokenize("releve\u0301"));
  });

  it("strips elided articles without touching English contractions", () => {
    expect(tokenize("d'énergie qu'elle")).toEqual(["energie", "elle"]);
    expect(tokenize("don't it's O'Brien")).toEqual(["dont", "obrien"]);
  });

  it("tokenizes scripts other than Latin", () => {
    expect(tokenize("இயந்திரம் பழுது")).toEqual(["இயந்திரம்", "பழுது"]);
    expect(tokenize("मशीन बंद है")).toEqual(["मशीन", "बंद", "है"]);
    expect(tokenize("打电话")).toEqual(["打电", "电话"]);
  });

  it("splits sentences that start with an accented capital or another script", () => {
    expect(splitSentences("On coupe le four. Évitez la vanne rouge. Appelez Marc.")).toHaveLength(3);
    expect(splitSentences("先关机。再打电话！")).toEqual(["先关机。", "再打电话！"]);
    expect(splitSentences("मशीन बंद करें। फिर फोन करें।")).toHaveLength(2);
  });

  it("BM25 finds accented and non-Latin text", () => {
    const bm = new BM25([
      { id: "fr", text: "Le relevé du générateur se fait à 6 h" },
      { id: "zh", text: "机器坏了就给张伟打电话" },
      { id: "en", text: "Call the ACH desk when a file is rejected" },
    ]);
    expect(bm.search("releve generateur")[0].id).toBe("fr");
    expect(bm.search("relevé")[0].id).toBe("fr");
    expect(bm.search("打电话给谁")[0].id).toBe("zh");
  });

  it("BM25 ranks the relevant document first", () => {
    const bm = new BM25([
      { id: "a", text: "Run the reconciliation macro after the register posts" },
      { id: "b", text: "Call the JPMorgan ACH desk when a payment file is rejected" },
      { id: "c", text: "State notices go to Legal the same day" },
    ]);
    const hits = bm.search("what do I do when the ACH file is rejected");
    expect(hits[0].id).toBe("b");
  });

  it("fuses ranked lists with RRF", () => {
    const fused = rrf([[{ id: "x" }, { id: "y" }], [{ id: "y" }, { id: "x" }]]);
    expect(fused.get("x")).toBeCloseTo(fused.get("y")!);
  });

  it("extracts JSON from fenced or chatty replies", () => {
    expect(extractJson('Sure! ```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('<think>hmm</think> Here you go: {"say":"Hi \\"there\\"","n":[1,2]} thanks')).toEqual({ say: 'Hi "there"', n: [1, 2] });
  });
});

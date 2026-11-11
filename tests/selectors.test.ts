// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { chessCom, lichess } from "../pages/content/src/selectors";

/**
 * These run the selectors against saved copies of the real pages. When a site
 * changes its markup: save a fresh snapshot into tests/fixtures, watch this
 * fail, and fix pages/content/src/selectors.ts.
 */
const load = (name: string): Document =>
  new DOMParser().parseFromString(
    readFileSync(resolve(__dirname, "fixtures", name), "utf8"),
    "text/html",
  );

describe("Chess.com selectors", () => {
  it("recognises game URLs and ignores everything else", () => {
    expect(chessCom.isGamePage("/game/live/188647699045")).toBe(true);
    expect(chessCom.isGamePage("/game/daily/123456")).toBe(true);
    expect(chessCom.isGamePage("/game/188647699045")).toBe(true);
    expect(chessCom.isGamePage("/play/online")).toBe(true);
    expect(chessCom.isGamePage("/play/computer")).toBe(false);
    expect(chessCom.isGamePage("/home")).toBe(false);
    expect(chessCom.isGamePage("/puzzles/rated")).toBe(false);
    expect(chessCom.gameId("/game/live/188647699045")).toBe("188647699045");
    expect(chessCom.gameId("/play/online")).toBeNull();
    expect(chessCom.isConcreteGame("/play/online")).toBe(false);
  });

  it('treats placeholder names on an unloaded page as "no opponent yet"', () => {
    const doc = load("chesscom-skeleton.html");
    expect(chessCom.playerBar(doc)).not.toBeNull();
    expect(chessCom.opponent(doc)).toBeNull();
    expect(chessCom.bottomPlayer(doc)).toBeNull();
    expect(chessCom.shownRating(doc)).toBeNull();
    expect(chessCom.isGameOver(doc)).toBe(false);
  });

  it("reads both players, the shown rating and the colours from a game in progress", () => {
    const doc = load("chesscom-live.html");
    expect(chessCom.opponent(doc)).toBe("sample_opponent");
    expect(chessCom.bottomPlayer(doc)).toBe("sample_me");
    expect(chessCom.shownRating(doc)).toBe(1184);
    expect(chessCom.myColor(doc)).toBe("white");
    expect(chessCom.isGameOver(doc)).toBe(false);
    expect(chessCom.pillLimit(doc)?.classList.contains("clock-top")).toBe(true);
    expect(chessCom.cardAnchor(doc)?.id).toBe("board-layout-player-bottom");
    expect(chessCom.watched(doc)).toHaveLength(2);
  });

  it("reads a finished game as captured from the real site", () => {
    const doc = load("chesscom-finished.html");
    expect(chessCom.opponent(doc)).toBe("pouya21");
    expect(chessCom.bottomPlayer(doc)).toBe("Hikaru");
    // After the game the rating moves into the end-of-game block, without brackets.
    expect(chessCom.shownRating(doc)).toBe(3093);
    expect(chessCom.timeClass(doc, "/game/live/188647699045")).toBe("blitz");
    expect(chessCom.myColor(doc)).toBe("white");
    // The stopped clock still carries the "side to move" class, so the end-of-game elements decide.
    expect(doc.querySelector(".clock-player-turn")).not.toBeNull();
    expect(chessCom.isGameOver(doc)).toBe(true);
    expect(chessCom.isLoggedOut(doc)).toBe(true);
  });

  it("is not logged out when the page has no log-in link", () => {
    const doc = load("chesscom-live.html");
    expect(chessCom.isLoggedOut(doc)).toBe(false);
  });

  it("sees the game as over once no clock is running", () => {
    const doc = load("chesscom-live.html");
    doc
      .querySelector(".clock-player-turn")
      ?.classList.remove("clock-player-turn");
    expect(chessCom.isGameOver(doc)).toBe(true);
  });

  it("finds the rating wherever Chess.com has kept it", () => {
    const doc = load("chesscom-live.html");
    const rating = doc.querySelector(
      '#board-layout-player-top [data-user-block-part="rating"]',
    );
    if (!rating) throw new Error("fixture has no rating element");
    rating.textContent = "1184";
    expect(chessCom.shownRating(doc)).toBe(1184);
    rating.outerHTML = '<span data-cy="user-tagline-rating">(1422)</span>';
    expect(chessCom.shownRating(doc)).toBe(1422);
    doc
      .querySelector('#board-layout-player-top [data-cy="user-tagline-rating"]')
      ?.remove();
    expect(chessCom.shownRating(doc)).toBeNull();
  });

  it("recognises the running clock on older page variants and the game-over banner", () => {
    const doc = load("chesscom-live.html");
    const clock = doc.querySelector(".clock-player-turn");
    clock?.classList.replace("clock-player-turn", "clock-playerTurn");
    expect(chessCom.isGameOver(doc)).toBe(false);
    doc.body.insertAdjacentHTML(
      "beforeend",
      '<div class="game-over-header-component"></div>',
    );
    expect(chessCom.isGameOver(doc)).toBe(true);
  });

  it("knows a daily game from its URL", () => {
    const doc = load("chesscom-live.html");
    expect(chessCom.timeClass(doc, "/game/daily/123")).toBe("daily");
    // The captured game in progress is a daily game, and the page says so.
    expect(chessCom.timeClass(doc, "/game/live/123")).toBe("daily");
    // The attribute holds a default before the game has loaded, so it is ignored then.
    expect(
      chessCom.timeClass(load("chesscom-skeleton.html"), "/game/live/123"),
    ).toBeNull();
  });
});

describe("Lichess selectors", () => {
  it("recognises game URLs and ignores same-length site pages", () => {
    expect(lichess.isGamePage("/l0xewy0P")).toBe(true);
    expect(lichess.isGamePage("/l0xewy0P/black")).toBe(true);
    expect(lichess.isGamePage("/l0xewy0PabCd")).toBe(true);
    expect(lichess.isGamePage("/tv/blitz")).toBe(true);
    expect(lichess.isGamePage("/training")).toBe(false);
    expect(lichess.isGamePage("/analysis")).toBe(false);
    expect(lichess.isGamePage("/@/someone")).toBe(false);
    expect(lichess.isGamePage("/")).toBe(false);
    expect(lichess.gameId("/l0xewy0PabCd")).toBe("l0xewy0P");
    expect(lichess.gameId("/tv/blitz")).toBeNull();
  });

  it("reads players, rating, time control and orientation from a live game", () => {
    const doc = load("lichess-live.html");
    expect(lichess.opponent(doc)).toBe("canc3111");
    expect(lichess.bottomPlayer(doc)).toBe("Ivan124");
    expect(lichess.shownRating(doc)).toBe(2782);
    expect(lichess.timeClass(doc, "/tv/blitz")).toBe("blitz");
    expect(lichess.myColor(doc)).toBe("black");
    expect(lichess.loggedInUser(doc)).toBeNull();
    expect(lichess.isLoggedOut(doc)).toBe(true);
    expect(lichess.isGameOver(doc)).toBe(false);
    expect(lichess.cardAnchor(doc)).not.toBeNull();
    expect(lichess.pillLimit(doc)?.textContent).toBe("2782");
  });

  it("reads the logged-in user and the end of the game", () => {
    const doc = load("lichess-live.html");
    doc.body.setAttribute("data-user", "ivan124");
    expect(lichess.loggedInUser(doc)).toBe("ivan124");
    doc
      .querySelector(".rmoves")
      ?.insertAdjacentHTML(
        "beforeend",
        '<div class="result-wrap"><p class="result">1-0</p></div>',
      );
    expect(lichess.isGameOver(doc)).toBe(true);
  });

  it("returns no opponent for an anonymous or computer player", () => {
    const doc = load("lichess-live.html");
    const top = doc.querySelector(".ruser-top");
    if (top) top.innerHTML = "<name>Stockfish level 3</name>";
    expect(lichess.opponent(doc)).toBeNull();
  });
});

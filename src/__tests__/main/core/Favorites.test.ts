import{describe,it,expect}from"vitest";
import{setFavoriteIds,isFavoriteId,favoriteIds}from"../../../main/core/Favorites.js";
describe("favorites mirror",()=>{
    it("mirrors the valid string ids it is given",()=>{
        setFavoriteIds(["add","mult"]);
        expect(isFavoriteId("add")).toBe(true);
        expect(isFavoriteId("divid")).toBe(false);
        expect(favoriteIds()).toEqual(["add","mult"]);
    });
    it("drops non-string and empty values",()=>{
        setFavoriteIds(["add","",null as unknown as string,3 as unknown as string]);
        expect(favoriteIds()).toEqual(["add"]);
    });
    it("falls back to an empty list for a non-array",()=>{
        setFavoriteIds("add" as unknown as string[]);
        expect(favoriteIds()).toEqual([]);
    });
    it("returns a copy the caller cannot mutate",()=>{
        setFavoriteIds(["add"]);
        favoriteIds().push("mult");
        expect(isFavoriteId("mult")).toBe(false);
    });
});

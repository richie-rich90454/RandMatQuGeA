import {describe,it,expect} from "vitest";
import * as geom from "../../../modules/Geometry/index.js";
describe("Geometry index exports",()=>{
    it("re-exports the registered generators",()=>{
        expect(typeof geom.generateAreaCircle).toBe("function");
        expect(typeof geom.generateVolumeSphere).toBe("function");
        expect(typeof geom.generatePythagorean).toBe("function");
        expect(typeof geom.generateParabola).toBe("function");
        expect(typeof geom.generateEllipse).toBe("function");
    });
});

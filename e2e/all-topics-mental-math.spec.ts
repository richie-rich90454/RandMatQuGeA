import {test} from "@playwright/test";
import {gotoApp, topicsForCategory, verifyTopicMatrix, DIFFICULTIES} from "./helpers";

const topicIds = topicsForCategory("Mental Math");

for (const diff of DIFFICULTIES){
    test(`Mental Math topics generate and accept the correct answer (${diff})`, async ({page})=>{
        test.setTimeout(1800000);
        await gotoApp(page, {appSettings: {scope: "all", difficulty: diff}});
        await verifyTopicMatrix(page, topicIds, diff);
    });
}

export interface TopicEntry{
    id: string;
    scope: string;
    fn: string;
}
export class TopicRegistry{
    private _topics: Map<string, TopicEntry>=new Map();
    registerTopic(id: string, scope: string, fn: string): void{
        this._topics.set(id, {id, scope, fn});
    }
    getTopic(id: string): TopicEntry|undefined{
        return this._topics.get(id);
    }
    hasTopic(id: string): boolean{
        return this._topics.has(id);
    }
    getAllTopics(): Map<string, TopicEntry>{
        return this._topics;
    }
    clear(): void{
        this._topics.clear();
    }
    getScopeCount(scope: string): number{
        let count=0;
        for(let entry of this._topics.values()){
            if(entry.scope===scope) count++;
        }
        return count;
    }
    getTopicIds(): string[]{
        return Array.from(this._topics.keys());
    }
    getTopicsByScope(scope: string): TopicEntry[]{
        let result: TopicEntry[]=[];
        for (let entry of this._topics.values()){
            if (entry.scope===scope){
                result.push(entry);
            }
        }
        return result;
    }
    getTopicIdsByScope(scope: string): string[]{
        let result: string[]=[];
        for(let[ id,entry] of this._topics){
            if(entry.scope===scope) result.push(id);
        }
        return result;
    }
}
export let topicRegistry: TopicRegistry=new TopicRegistry();
export function registerTopic(id: string, scope: string, fn: string): void{
    topicRegistry.registerTopic(id, scope, fn);
}
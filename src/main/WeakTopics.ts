import{getWeakTopics}from"./services/Backend";
import{selectTopic,topicName}from"./Topics";
import{generateQuestion}from"./Generation";
import*as settings from"./Settings";
import{effectivePersistence}from"./Settings";
import*as ui from"./Ui";
import{appState}from"./core/StateStore";
import{adaptiveAvailable}from"../utils/envUtils";
let weakTopicsModal:HTMLElement|null=null;
let weakTopicsList:HTMLElement|null=null;
export async function checkAndShowWeakTopicsPopup(){
    if(!settings.settings.showWeakTopicsPopup)return;
    // The surface is already hidden where adaptive learning cannot run, so this
    // guard is not redundant: the button that opens this is removed at boot but the
    // function is also reachable from a session ending, and a hidden entry point is
    // still an entry point. It also means the desktop-only notice this used to show
    // on press is gone with the press.
    if(!adaptiveAvailable(effectivePersistence()))return;
    try{
        let weakTopics=await getWeakTopics(5);
        if(!weakTopics||weakTopics.length===0){ui.showNotification("No weak topics yet — answer more questions to get recommendations.","info");return;}
        weakTopicsModal=document.getElementById("weak-topics-modal");
        weakTopicsList=document.getElementById("weak-topics-list");
        if(!weakTopicsModal||!weakTopicsList)return;
        weakTopicsList.innerHTML="";
        for(const topic of weakTopics){
            let name=topicName(topic.topic_id);
            let accuracyPercent=Math.round(topic.accuracy*100);
            let item=document.createElement("div");
            item.className="weak-topic-item";
            let info=document.createElement("div");
            info.className="weak-topic-info";
            let nameEl=document.createElement("div");
            nameEl.className="weak-topic-name";
            nameEl.textContent=name;
            let statsEl=document.createElement("div");
            statsEl.className="weak-topic-stats";
            statsEl.textContent="Accuracy: "+accuracyPercent+"% ("+topic.attempts+" attempts)";
            info.appendChild(nameEl);
            info.appendChild(statsEl);
            let practice=document.createElement("button");
            practice.className="secondary-button practice-topic-btn";
            practice.textContent="Practice";
            practice.dataset.topic=topic.topic_id;
            item.appendChild(info);
            item.appendChild(practice);
            weakTopicsList.appendChild(item);
        }
        // The buttons were just built into this list, so one handler on the list
        // serves every one of them. Assigning rather than adding keeps a second
        // open from stacking a second handler on the same element.
        weakTopicsList.onclick=(e:Event)=>{
            let button=(e.target as Element|null)?.closest(".practice-topic-btn");
            if(!button)return;
            const topicId=button.getAttribute("data-topic");
            if(topicId){
                selectTopic(topicId);
                generateQuestion(topicId).catch((err:unknown)=>ui.showNotification("Failed to generate question: "+((err as Error)?.message||err),"warning"));
                weakTopicsModal?.classList.remove("show");
            }
        };
        let dismissBtn=document.getElementById("weak-topics-dismiss");
        if(dismissBtn)dismissBtn.onclick=()=>weakTopicsModal?.classList.remove("show");
        let practiceAllBtn=document.getElementById("weak-topics-practice-all");
        if(practiceAllBtn){
            practiceAllBtn.onclick=()=>{
                if(weakTopics.length>0){
                    appState.weakTopicQueue=weakTopics.map((t:{topic_id:string,accuracy:number,attempts:number})=>t.topic_id);
                    let firstTopic=appState.weakTopicQueue.shift();
                    if(firstTopic){
                        selectTopic(firstTopic);
                        generateQuestion(firstTopic).catch((err:unknown)=>ui.showNotification("Failed to generate question: "+((err as Error)?.message||err),"warning"));
                        ui.showNotification("Practicing all weak topics — click Generate to continue through the queue.","info");
                    }
                }
                weakTopicsModal?.classList.remove("show");
            };
        }
        const closeBtn=document.getElementById("weak-topics-close");
        if(closeBtn)closeBtn.onclick=()=>weakTopicsModal?.classList.remove("show");
        weakTopicsModal.classList.add("show");
    }
    catch(e){
        console.warn("Failed to load weak topics popup:",e);
    }
}
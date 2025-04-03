document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const agentList = document.getElementById('agent-list');
    const threadList = document.getElementById('thread-list');
    const messageView = document.getElementById('message-view');
    const messagesTitle = document.getElementById('messages-title');
    const broadcastContent = document.getElementById('broadcast-content');
    const broadcastUrgent = document.getElementById('broadcast-urgent');
    const sendBroadcastBtn = document.getElementById('send-broadcast-btn');
    const broadcastStatus = document.getElementById('broadcast-status');
    const workflowList = document.getElementById('workflow-list');
    const agentDetailView = document.getElementById('agent-detail-view');
    const agentDetailContent = document.getElementById('agent-detail-content');
    const closeAgentDetailBtn = document.getElementById('close-agent-detail-btn');
    const projectList = document.getElementById('project-list');
    const goalsList = document.getElementById('goals-list');
    const agentNetwork = document.getElementById('agent-network');
    const pertChart = document.getElementById('pert-chart');
    const networkLoading = document.getElementById('network-loading');
    const pertLoading = document.getElementById('pert-loading');

    // Data storage
    let currentData = { 
        agents: [], 
        threads: {}, 
        workflows: {}, 
        projects: {},
        goals: {}
    };
    let selectedThreadId = null;
    const API_ENDPOINT = '/api/dashboard-data'; 
    const BROADCAST_ENDPOINT = '/api/broadcast'; 

    // --- Data Fetching and Rendering ---
    async function fetchData() {
        try {
            const response = await fetch(API_ENDPOINT);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            console.log('Fetched data:', data);
            currentData = data;
            
            renderDashboard();
        } catch (error) {
            console.error('Error fetching dashboard data:', error);
            if (agentList) agentList.innerHTML = `<li>Error loading agents: ${error.message}</li>`;
            if (threadList) threadList.innerHTML = `<li>Error loading threads: ${error.message}</li>`;
            if (workflowList) workflowList.innerHTML = `<li>Error loading workflows: ${error.message}</li>`;
            if (projectList) projectList.innerHTML = `<li>Error loading projects: ${error.message}</li>`;
            if (goalsList) goalsList.innerHTML = `<li>Error loading goals: ${error.message}</li>`;
            if (messageView) messageView.innerHTML = `<p>Error loading data: ${error.message}. Please check server logs.</p>`;
        }
    }

    function renderDashboard() {
        renderAgentList();
        renderThreadList();
        renderWorkflowList();
        renderProjectList();
        renderGoalsList();
        renderMessageView();
        renderAgentNetwork();
        renderPertChart();
    }

    function renderAgentList() {
        if (!agentList) return;
        agentList.innerHTML = ''; 
        (currentData.agents || []).forEach(agent => { 
            const li = document.createElement('li');
            const statusClass = `status-${agent.status || 'offline'}`;
            li.innerHTML = `
                <span class="status-indicator ${statusClass}" title="${agent.status || 'offline'}"></span>
                <strong>${agent.name || agent.id}</strong> (${agent.role || 'N/A'}) ${agent.group ? `[${agent.group}]` : ''}
                <div class="agent-details">
                    <small>ID: ${agent.id}</small><br>
                    <small>Capabilities: ${agent.capabilities?.join(', ') || 'None'}</small><br>
                    ${agent.current_task ? `<small title="${agent.current_task}">Task: ${agent.current_task.substring(0, 30)}...</small><br>` : '<small>Task: Idle</small><br>'}
                    ${agent.current_plan_summary ? `<small title="${agent.current_plan_summary}">Plan: ${agent.current_plan_summary.substring(0, 30)}...</small><br>` : ''}
                    ${agent.status === 'busy' && agent.progress_metric !== undefined && agent.progress_metric !== null ? `<small>Progress: ${(agent.progress_metric * 100).toFixed(0)}%</small><br>` : ''}
                    ${agent.error_info ? `<small style="color: red;" title="${agent.error_info}">Error: ${agent.error_info.substring(0, 30)}...</small><br>` : ''}
                    <small>Last Seen: ${agent.last_seen ? new Date(agent.last_seen).toLocaleString() : 'Never'}</small>
                </div>
            `;
            // Add click listener to show details
            li.addEventListener('click', () => showAgentDetails(agent.id)); 
            agentList.appendChild(li);
        });
    }

    // --- Render Workflow List ---
    function renderWorkflowList() {
        if (!workflowList) return;
        workflowList.innerHTML = ''; // Clear list
        
        const workflows = currentData.workflows || {};
        if (Object.keys(workflows).length === 0) {
            workflowList.innerHTML = '<li>No workflows defined yet.</li>';
            return;
        }
        
        Object.entries(workflows).forEach(([workflowId, workflow]) => {
            const li = document.createElement('li');
            
            // Count number of steps
            const steps = workflow.steps || [];
            const stepsCount = Array.isArray(steps) ? steps.length : Object.keys(steps).length;
            const completedSteps = Array.isArray(steps) 
                ? steps.filter(s => s.status === 'completed').length 
                : Object.values(steps).filter(s => s.status === 'completed').length;
            
            const workflowInfo = document.createElement('span');
            workflowInfo.innerHTML = `
                ${workflow.name || `Workflow ${workflowId}`} 
                <small>(${workflow.status || 'pending'}) - ${completedSteps}/${stepsCount} steps</small>
            `;
            workflowInfo.style.cursor = 'pointer';
            workflowInfo.onclick = (e) => {
                e.stopPropagation();
                prepareAndShowCommand('get_workflow_details', { workflow_id: workflowId });
            };

            const executeBtn = document.createElement('button');
            executeBtn.textContent = '▶ Run';
            executeBtn.title = 'Execute Workflow';
            executeBtn.disabled = workflow.status === 'running'; // Disable if already running
            executeBtn.onclick = (e) => {
                e.stopPropagation();
                prepareAndShowCommand('execute_workflow', { 
                    workflow_id: workflowId, 
                    triggering_agent_id: 'dashboard-user'
                });
            };

            li.appendChild(workflowInfo);
            li.appendChild(executeBtn);
            workflowList.appendChild(li);
        });
    }


    function renderThreadList() {
        if (!threadList) return;
        threadList.innerHTML = ''; 
        Object.entries(currentData.threads || {}).forEach(([threadId, thread]) => { 
            const li = document.createElement('li');
            const participantCount = thread.participants?.length || 0;
            
            const threadHeader = document.createElement('div');
            threadHeader.style.display = 'flex';
            threadHeader.style.justifyContent = 'space-between';
            threadHeader.style.alignItems = 'center';

            const titleSpan = document.createElement('span');
            titleSpan.innerHTML = `
                ${thread.title || `Thread ${threadId}`} 
                <span style="font-size: 0.8em; color: #666;">(${participantCount} participant${participantCount !== 1 ? 's' : ''})</span>
            `;
            titleSpan.style.cursor = 'pointer'; 
            titleSpan.onclick = () => { 
                selectedThreadId = threadId;
                renderMessageView();
                document.querySelectorAll('#thread-list li').forEach(item => {
                    item.style.fontWeight = 'normal';
                    item.style.backgroundColor = ''; 
                });
                li.style.fontWeight = 'bold';
                li.style.backgroundColor = '#e9ecef'; 
            };

            const buttonContainer = document.createElement('span');
            buttonContainer.style.marginLeft = '10px';

            const detailsBtn = document.createElement('button');
            detailsBtn.textContent = '...'; 
            detailsBtn.title = 'Get Thread Details';
            detailsBtn.style.padding = '1px 4px';
            detailsBtn.style.fontSize = '0.8em';
            detailsBtn.onclick = (e) => {
                e.stopPropagation(); 
                prepareAndShowCommand('get_thread_details', { thread_id: threadId });
            };
            
            const addBtn = document.createElement('button');
            addBtn.textContent = '+';
            addBtn.title = 'Prepare Add Participant Command';
            addBtn.style.padding = '1px 4px';
            addBtn.style.fontSize = '0.8em';
            addBtn.style.marginLeft = '3px';
             addBtn.onclick = (e) => {
                e.stopPropagation(); 
                const agentToAdd = prompt("Enter Agent ID to add:"); 
                if (agentToAdd) {
                     prepareAndShowCommand('add_participant_to_thread', { 
                         thread_id: threadId, 
                         agent_id_to_add: agentToAdd, 
                         inviting_agent_id: 'dashboard-user' 
                     });
                }
            };

            const removeBtn = document.createElement('button');
            removeBtn.textContent = '-';
            removeBtn.title = 'Prepare Remove Participant Command';
            removeBtn.style.padding = '1px 4px';
            removeBtn.style.fontSize = '0.8em';
            removeBtn.style.marginLeft = '3px';
            removeBtn.onclick = (e) => {
                e.stopPropagation(); 
                const agentToRemove = prompt("Enter Agent ID to remove:"); 
                 if (agentToRemove) {
                    prepareAndShowCommand('remove_participant_from_thread', { 
                        thread_id: threadId, 
                        agent_id_to_remove: agentToRemove, 
                        removing_agent_id: 'dashboard-user' 
                    });
                }
            };

            buttonContainer.appendChild(detailsBtn);
            buttonContainer.appendChild(addBtn);
            buttonContainer.appendChild(removeBtn);
            
            threadHeader.appendChild(titleSpan);
            threadHeader.appendChild(buttonContainer);
            
            li.dataset.threadId = threadId; 
            li.appendChild(threadHeader); 
            
            if (threadId === selectedThreadId) {
                 li.style.fontWeight = 'bold';
                 li.style.backgroundColor = '#e9ecef';
            }

            threadList.appendChild(li);
        });
    }

    function renderMessageView() {
        if (!messageView || !messagesTitle) return;

        if (selectedThreadId && currentData.threads && currentData.threads[selectedThreadId]) { 
            const thread = currentData.threads[selectedThreadId];
            messagesTitle.textContent = `Messages: ${thread.title || `Thread ${selectedThreadId}`}`;
            messageView.innerHTML = ''; 

            if (thread.messages && thread.messages.length > 0) {
                thread.messages.forEach(msg => {
                    const msgDiv = document.createElement('div');
                    msgDiv.classList.add('message');
                    const sender = (currentData.agents || []).find(a => a.id === msg.sender_id);
                    const senderName = sender ? sender.name : msg.sender_id;
                    msgDiv.innerHTML = `
                        <span class="sender">${senderName}:</span>
                        <span>${msg.content}</span>
                        <span class="timestamp">${new Date(msg.timestamp).toLocaleString()}</span>
                        ${msg.urgent ? '<span style="color:red; margin-left: 5px;">(Urgent)</span>' : ''}
                    `;
                    messageView.appendChild(msgDiv);
                });
                messageView.scrollTop = messageView.scrollHeight;
            } else {
                messageView.innerHTML = '<p>No messages in this thread yet.</p>';
            }
        } else {
            messagesTitle.textContent = 'Messages';
            messageView.innerHTML = '<p>Select a thread to view messages.</p>';
        }
    }

     // --- NEW: Show Agent Details ---
    function showAgentDetails(agentId) {
        if (!agentDetailView || !agentDetailContent || !currentData.agents) return;

        const agent = currentData.agents.find(a => a.id === agentId);
        if (!agent) {
            agentDetailContent.innerHTML = '<p>Agent not found.</p>';
            agentDetailView.style.display = 'block';
            return;
        }

        // Populate details
        agentDetailContent.innerHTML = `
            <p><strong>ID:</strong> ${agent.id}</p>
            <p><strong>Name:</strong> ${agent.name || 'N/A'}</p>
            <p><strong>Role:</strong> ${agent.role || 'N/A'}</p>
            <p><strong>Group:</strong> ${agent.group || 'N/A'}</p>
            <p><strong>Model:</strong> ${agent.model_type || 'N/A'} (${agent.model_version || 'N/A'})</p>
            <p><strong>Status:</strong> ${agent.status || 'offline'}</p>
            <p><strong>Capabilities:</strong> ${agent.capabilities?.join(', ') || 'None'}</p>
            <p><strong>Current Task:</strong> ${agent.current_task || 'Idle'}</p>
            <p><strong>Current Plan:</strong> ${agent.current_plan_summary || 'None'}</p>
            <p><strong>Progress:</strong> ${agent.status === 'busy' && agent.progress_metric !== undefined && agent.progress_metric !== null ? `${(agent.progress_metric * 100).toFixed(0)}%` : 'N/A'}</p>
            <p><strong>Last Error:</strong> ${agent.error_info || 'None'}</p>
            <p><strong>Last Seen:</strong> ${agent.last_seen ? new Date(agent.last_seen).toLocaleString() : 'Never'}</p>
            <p><strong>Registered:</strong> ${agent.registered_at ? new Date(agent.registered_at).toLocaleString() : 'N/A'}</p>
            
            {/* Add Action Buttons */}
            <button onclick="prepareAndShowCommand('assign_role', { agent_id: '${agent.id}', role: prompt('Enter new role:') || '${agent.role}' , assigning_agent_id: 'dashboard-user'})">Assign Role</button>
            <button onclick="prepareAndShowCommand('delegate_subtask', { assigned_agent_id: '${agent.id}', subtask_id: 'manual-task-' + Date.now(), subtask_description: prompt('Enter task description:'), coordinator_agent_id: 'dashboard-user' })">Delegate Task</button>
            <button onclick="prepareAndShowCommand('request_assistance', { target_agent_id: '${agent.id}', task_description: prompt('Enter assistance request:'), requesting_agent_id: 'dashboard-user' })">Request Assistance From</button>
        `;

        agentDetailView.style.display = 'block'; // Show the panel
    }

    // Add listener for the close button
    if (closeAgentDetailBtn) {
        closeAgentDetailBtn.onclick = () => {
            if (agentDetailView) agentDetailView.style.display = 'none';
        };
    }


    // --- Helper to display prepared commands ---
    function prepareAndShowCommand(toolName, args) {
        if (!broadcastStatus) return;

        const commandData = {
            server_name: "team-communications", 
            tool_name: toolName,
            arguments: args
        };

        broadcastStatus.innerHTML = ''; 
        broadcastStatus.textContent = `Prepared command for ${toolName}. Copy and ask an agent to execute:`;
        
        const commandPre = document.createElement('pre');
        commandPre.style.whiteSpace = 'pre-wrap'; 
        commandPre.style.wordBreak = 'break-all'; 
        commandPre.style.backgroundColor = '#eee';
        commandPre.style.padding = '5px';
        commandPre.style.marginTop = '5px';
        commandPre.textContent = JSON.stringify(commandData, null, 2);
        
        const copyButton = document.createElement('button');
        copyButton.textContent = 'Copy Command';
        copyButton.style.marginLeft = '10px';
        copyButton.style.padding = '2px 5px';
        copyButton.style.fontSize = '0.8em';
        copyButton.onclick = () => {
            navigator.clipboard.writeText(JSON.stringify(commandData, null, 2))
                .then(() => {
                    copyButton.textContent = 'Copied!';
                    setTimeout(() => { copyButton.textContent = 'Copy Command'; }, 2000);
                })
                .catch(err => console.error('Failed to copy command:', err));
        };

        broadcastStatus.appendChild(commandPre);
        broadcastStatus.appendChild(copyButton);
        broadcastStatus.style.color = '#333'; 

         setTimeout(() => {
            if (broadcastStatus && broadcastStatus.contains(commandPre)) { 
                 broadcastStatus.textContent = '';
            }
        }, 15000); 
    }


    // --- Broadcast Functionality ---

    async function sendBroadcast() {
        if (!broadcastContent || !sendBroadcastBtn || !broadcastStatus || !broadcastUrgent) return;

        const content = broadcastContent.value.trim(); 
        const isUrgent = broadcastUrgent.checked; 

        if (!content) {
            broadcastStatus.textContent = 'Error: Message content cannot be empty.';
            broadcastStatus.style.color = 'red';
            return;
        }

        const recipientIds = (currentData.agents || []).map(a => a.id);
        if (recipientIds.length === 0) {
             broadcastStatus.textContent = 'Error: No agents found to broadcast to.';
             broadcastStatus.style.color = 'red';
             return;
        }

        const senderId = 'dashboard-broadcaster';

        sendBroadcastBtn.disabled = true;
        broadcastStatus.textContent = 'Sending...';
        broadcastStatus.style.color = 'orange';

        try {
            const response = await fetch(BROADCAST_ENDPOINT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sender_id: senderId, recipient_ids: recipientIds, content: content, urgent: isUrgent }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || `HTTP error! status: ${response.status}`);
            }

            broadcastStatus.innerHTML = ''; 
            broadcastStatus.textContent = result.message || 'Broadcast prepared successfully!';
            if (result.mcpCommand) {
                const commandPre = document.createElement('pre');
                commandPre.style.whiteSpace = 'pre-wrap'; 
                commandPre.style.wordBreak = 'break-all'; 
                commandPre.style.backgroundColor = '#eee';
                commandPre.style.padding = '5px';
                commandPre.style.marginTop = '5px';
                commandPre.textContent = JSON.stringify(result.mcpCommand, null, 2);
                
                const copyButton = document.createElement('button');
                copyButton.textContent = 'Copy Command';
                copyButton.style.marginLeft = '10px';
                copyButton.style.padding = '2px 5px';
                copyButton.style.fontSize = '0.8em';
                copyButton.onclick = () => {
                    navigator.clipboard.writeText(JSON.stringify(result.mcpCommand, null, 2))
                        .then(() => {
                            copyButton.textContent = 'Copied!';
                            setTimeout(() => { copyButton.textContent = 'Copy Command'; }, 2000);
                        })
                        .catch(err => console.error('Failed to copy command:', err));
                };

                broadcastStatus.appendChild(commandPre);
                broadcastStatus.appendChild(copyButton); 
            }
            broadcastStatus.style.color = 'green';
            broadcastContent.value = ''; 
            broadcastUrgent.checked = false; // Reset checkbox
            // fetchData(); // Optionally refresh
        } catch (error) { 
            console.error('Error sending broadcast:', error);
            broadcastStatus.textContent = `Error: ${error.message}`;
            broadcastStatus.style.color = 'red';
        } finally {
            sendBroadcastBtn.disabled = false;
            setTimeout(() => {
                if (broadcastStatus && (broadcastStatus.textContent?.startsWith('Broadcast prepared') || broadcastStatus.textContent?.startsWith('Error:'))) {
                     broadcastStatus.textContent = '';
                }
            }, 5000);
        }
    }

    if (sendBroadcastBtn) {
        sendBroadcastBtn.addEventListener('click', sendBroadcast);
    }

    // --- Initialization ---
    fetchData(); 
    setInterval(fetchData, 5000); 
});

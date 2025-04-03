document.addEventListener('DOMContentLoaded', () => {
    const agentList = document.getElementById('agent-list');
    const threadList = document.getElementById('thread-list');
    const messageView = document.getElementById('message-view');
    const messagesTitle = document.getElementById('messages-title');
    const broadcastContent = document.getElementById('broadcast-content');
    const broadcastUrgent = document.getElementById('broadcast-urgent'); // Get checkbox
    const sendBroadcastBtn = document.getElementById('send-broadcast-btn');
    const broadcastStatus = document.getElementById('broadcast-status');

    let currentData = { agents: [], threads: {} }; // Store fetched data
    let selectedThreadId = null;
    const API_ENDPOINT = '/api/dashboard-data'; // Endpoint we will create on the server
    const BROADCAST_ENDPOINT = '/api/broadcast'; // Endpoint for triggering broadcast

    // --- Data Fetching and Rendering ---

    async function fetchData() {
        try {
            const response = await fetch(API_ENDPOINT);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            currentData = await response.json();
            renderDashboard();
        } catch (error) {
            console.error('Error fetching dashboard data:', error);
            // Display error message on the dashboard
            if (agentList) agentList.innerHTML = '<li>Error loading agents.</li>';
            if (threadList) threadList.innerHTML = '<li>Error loading threads.</li>';
            if (messageView) messageView.innerHTML = '<p>Error loading data. Please check server logs.</p>';
        }
    }

    function renderDashboard() {
        renderAgentList();
        renderThreadList();
        renderMessageView(); // Re-render messages if a thread is selected
    }

    function renderAgentList() {
        if (!agentList) return;
        if (!agentList) return;
        agentList.innerHTML = ''; // Clear existing list
        (currentData.agents || []).forEach(agent => { // Add default empty array
            const li = document.createElement('li');
            const statusClass = `status-${agent.status || 'offline'}`;
            // Use status indicator span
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
            agentList.appendChild(li);
        });
    }

    function renderThreadList() {
        if (!threadList) return;
        if (!threadList) return;
        threadList.innerHTML = ''; // Clear existing list
        Object.entries(currentData.threads || {}).forEach(([threadId, thread]) => { // Add default empty object
            const li = document.createElement('li');
            const participantCount = thread.participants?.length || 0;
            li.innerHTML = `
                ${thread.title || `Thread ${threadId}`} 
                <span style="font-size: 0.8em; color: #666;">(${participantCount} participant${participantCount !== 1 ? 's' : ''})</span>
            `;
            li.dataset.threadId = threadId; // Store thread ID for click handling
            li.addEventListener('click', () => {
                selectedThreadId = threadId;
                renderMessageView();
                // Highlight selected thread
                document.querySelectorAll('#thread-list li').forEach(item => {
                    item.style.fontWeight = 'normal';
                    item.style.backgroundColor = ''; // Reset background
                });
                li.style.fontWeight = 'bold';
                li.style.backgroundColor = '#e9ecef'; // Highlight background
            });
            threadList.appendChild(li);
        });
    }

    function renderMessageView() {
        if (!messageView || !messagesTitle) return;

        if (selectedThreadId && currentData.threads[selectedThreadId]) {
            const thread = currentData.threads[selectedThreadId];
            messagesTitle.textContent = `Messages: ${thread.title || `Thread ${selectedThreadId}`}`;
            messageView.innerHTML = ''; // Clear existing messages

            if (thread.messages && thread.messages.length > 0) {
                thread.messages.forEach(msg => {
                    const msgDiv = document.createElement('div');
                    msgDiv.classList.add('message');
                    // Find agent name for sender ID
                    const sender = currentData.agents.find(a => a.id === msg.sender_id);
                    const senderName = sender ? sender.name : msg.sender_id;
                    msgDiv.innerHTML = `
                        <span class="sender">${senderName}:</span>
                        <span>${msg.content}</span>
                        <span class="timestamp">${new Date(msg.timestamp).toLocaleString()}</span>
                        ${msg.urgent ? '<span style="color:red; margin-left: 5px;">(Urgent)</span>' : ''}
                    `;
                    messageView.appendChild(msgDiv);
                });
                // Scroll to the bottom
                messageView.scrollTop = messageView.scrollHeight;
            } else {
                messageView.innerHTML = '<p>No messages in this thread yet.</p>';
            }
        } else {
            messagesTitle.textContent = 'Messages';
            messageView.innerHTML = '<p>Select a thread to view messages.</p>';
        }
    }

    // --- Broadcast Functionality ---

    async function sendBroadcast() {
        if (!broadcastContent || !sendBroadcastBtn || !broadcastStatus) return;

        const content = broadcastContent.value.trim(); 
        const isUrgent = broadcastUrgent.checked; // Read checkbox state

        if (!content) {
            broadcastStatus.textContent = 'Error: Message content cannot be empty.';
            broadcastStatus.style.color = 'red';
            return;
        }

        // For simplicity, broadcasting to ALL known agents.
        // A more refined version could allow selecting recipients.
        const recipientIds = currentData.agents.map(a => a.id);
        if (recipientIds.length === 0) {
             broadcastStatus.textContent = 'Error: No agents found to broadcast to.';
             broadcastStatus.style.color = 'red';
             return;
        }

        // We need a sender ID. Let's hardcode 'dashboard-broadcaster' for now.
        // Ideally, this would be configurable or based on a logged-in user/agent.
        const senderId = 'dashboard-broadcaster';

        sendBroadcastBtn.disabled = true;
        broadcastStatus.textContent = 'Sending...';
        broadcastStatus.style.color = 'orange';

        try {
            const response = await fetch(BROADCAST_ENDPOINT, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    sender_id: senderId,
                    recipient_ids: recipientIds,
                    content: content,
                    urgent: isUrgent // Pass checkbox state
                }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || `HTTP error! status: ${response.status}`);
            }

            // Display the success message and the prepared command
            broadcastStatus.textContent = result.message || 'Broadcast prepared successfully!';
            if (result.mcpCommand) {
                // Display the command in a readable format
                const commandPre = document.createElement('pre');
                commandPre.style.whiteSpace = 'pre-wrap'; // Allow wrapping
                commandPre.style.wordBreak = 'break-all'; // Break long words
                commandPre.style.backgroundColor = '#eee';
                commandPre.style.padding = '5px';
                commandPre.style.marginTop = '5px';
                commandPre.textContent = JSON.stringify(result.mcpCommand, null, 2);
                
                // Add a copy button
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
                broadcastStatus.appendChild(copyButton); // Add button after the command
            }
            broadcastStatus.style.color = 'green';
            broadcastContent.value = ''; 
            // Optionally, refresh data after sending
            // fetchData();
        } catch (error) { 
            console.error('Error sending broadcast:', error);
            broadcastStatus.textContent = `Error: ${error.message}`;
            broadcastStatus.style.color = 'red';
        } finally {
            sendBroadcastBtn.disabled = false;
            // Clear status message after a few seconds
            setTimeout(() => {
                if (broadcastStatus) broadcastStatus.textContent = '';
            }, 5000);
        }
    }

    if (sendBroadcastBtn) {
        sendBroadcastBtn.addEventListener('click', sendBroadcast);
    }

    // --- Initialization ---
    fetchData(); // Initial data load
    setInterval(fetchData, 5000); // Refresh data every 5 seconds
});

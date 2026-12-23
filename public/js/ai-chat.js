document.addEventListener("DOMContentLoaded", () => {
    const form = document.querySelector("#ai-form");
    const input = document.querySelector("#ai-input");
    const sendButton = document.querySelector("#ai-send");
    const messages = document.querySelector("#ai-messages");
    const status = document.querySelector("#ai-status");
    const history = [];

    function addMessage(text, role) {
        const message = document.createElement("p");
        message.className = `ai-message ai-message--${role}`;
        message.textContent = text;
        messages.append(message);
        messages.scrollTop = messages.scrollHeight;
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const message = input.value.trim();

        if (!message || sendButton.disabled) {
            return;
        }

        addMessage(message, "user");
        input.value = "";
        status.textContent = "Wanderlust AI is thinking...";
        sendButton.disabled = true;

        try {
            const response = await fetch("/api/ai/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message, history }),
                signal: AbortSignal.timeout(50_000)
            });
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to get an AI response.");
            }

            addMessage(data.reply, "assistant");
            history.push(
                { role: "user", text: message },
                { role: "model", text: data.reply }
            );
            while (history.length > 10) {
                history.shift();
            }
            status.textContent = "";
        } catch (error) {
            status.textContent = error.name === "TimeoutError" || error.name === "AbortError"
                ? "This is taking longer than expected. Please try again."
                : error.message || "Unable to reach Wanderlust AI. Please try again.";
        } finally {
            sendButton.disabled = false;
            input.focus();
        }
    });
});

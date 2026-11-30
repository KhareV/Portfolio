"use client";

import { useState, useEffect, useRef, memo, useCallback } from "react";
import { ArrowRight, ArrowUpRight, Feather, RotateCw } from "lucide-react";
import { useMessage } from "../contexts/MessageContext";
import "./Chatbox.css";

const funFacts = [
  "Away from the keyboard, I play piano. I earned my Grade 3 certificate from Trinity College London.",
  "Software Engineer Intern at Walmart Global Tech (Sparkplug, May - Jul 2026); joining full-time as a Software Development Engineer in Jan 2027.",
  "Secured 3rd place at the Spectrum National Level Hackathon.",
  "Smart India Hackathon Finalist with MedWE (healthcare + blockchain platform).",
  "Ranked 19th out of 2000+ teams in the Devshouse Hackathon.",
  "I played football at district level.",
  "Before choosing computer science, I considered civil engineering and explored optometry.",
];

const starterQuestions = [
  ["About me", "Tell me about yourself"],
  ["Projects", "What projects have you built?"],
  ["Skills", "What are your strongest skills?"],
  ["Contact", "How can I contact you?"],
];

const AUTO_QUESTION = "who are you?";
const AUTO_ANSWER =
  "hey, i'm vedant. cs at VIT Chennai, joining Walmart Global Tech as an sde in jan 2027. i've built 40+ projects, won a few hackathons, and mostly build full-stack things with a bit of ai and blockchain mixed in. ask me anything.";

const CHAT_REQUEST_TIMEOUT_MS = 20000;
const CONNECTION_ERROR_ANSWER =
  "Sorry, I am having trouble connecting right now. Please try again in a moment.";

let messageIdCounter = 0;
const createMessageId = () => {
  messageIdCounter += 1;
  return `msg-${Date.now().toString(36)}-${messageIdCounter}`;
};

const ChatBox = () => {
  const { messages, setMessages } = useMessage();
  const [currMsg, setCurrMsg] = useState("");
  const [factIndex, setFactIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [autoAnswerText, setAutoAnswerText] = useState("");
  const [autoAnswerDone, setAutoAnswerDone] = useState(false);
  const isAutoIntroTyping = messages.length === 0 && !autoAnswerDone;

  const chatboxRef = useRef(null);
  // Synchronous in-flight guard (state would be stale inside the same task).
  const inFlightRef = useRef(false);
  const requestControllerRef = useRef(null);

  useEffect(() => {
    return () => {
      requestControllerRef.current?.abort();
    };
  }, []);

  const scrollToBottom = useCallback((behavior = "smooth") => {
    if (chatboxRef.current) {
      const chatContainer = chatboxRef.current;
      chatContainer.scrollTo({
        top: chatContainer.scrollHeight,
        behavior,
      });
    }
  }, []);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      scrollToBottom(isAutoIntroTyping ? "auto" : "smooth");
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [messages.length, isLoading, isAutoIntroTyping, scrollToBottom]);

  useEffect(() => {
    if (messages.length > 0) {
      setAutoAnswerDone(true);
      return;
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setAutoAnswerText(AUTO_ANSWER);
      setAutoAnswerDone(true);
      return;
    }

    let intervalId;
    const startDelay = window.setTimeout(() => {
      let cursor = 0;
      intervalId = window.setInterval(() => {
        cursor += 1;
        setAutoAnswerText(AUTO_ANSWER.slice(0, cursor));

        if (cursor >= AUTO_ANSWER.length) {
          window.clearInterval(intervalId);
          setAutoAnswerDone(true);
        }
      }, 20);
    }, 280);

    return () => {
      window.clearTimeout(startDelay);
      window.clearInterval(intervalId);
    };
  }, [messages.length]);

  const getResponse = useCallback(async (question) => {
    const controller = new AbortController();
    requestControllerRef.current = controller;
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      CHAT_REQUEST_TIMEOUT_MS,
    );

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
        signal: controller.signal,
      });

      if (!response.ok) throw new Error(`Status: ${response.status}`);
      const data = await response.json();
      if (typeof data?.answer !== "string" || !data.answer) {
        throw new Error("Invalid chat response");
      }
      return data.answer;
    } catch (error) {
      console.error("Error fetching response:", error);
      return CONNECTION_ERROR_ANSWER;
    } finally {
      window.clearTimeout(timeoutId);
      if (requestControllerRef.current === controller) {
        requestControllerRef.current = null;
      }
    }
  }, []);

  const askQuestion = useCallback(
    async (questionText) => {
      const trimmed = questionText.trim();
      if (!trimmed || inFlightRef.current) return;

      inFlightRef.current = true;
      const messageId = createMessageId();
      const setAnswer = (answer) =>
        setMessages((prevMessages) =>
          prevMessages.map((msg) =>
            msg.id === messageId ? { ...msg, answer } : msg,
          ),
        );

      setIsLoading(true);
      setMessages((prev) => [
        ...prev,
        { id: messageId, question: trimmed, answer: "Thinking..." },
      ]);

      try {
        const answer = await getResponse(trimmed);
        setAnswer(answer);
      } catch (error) {
        setAnswer("Sorry, something went wrong.");
      } finally {
        inFlightRef.current = false;
        setIsLoading(false);
      }
    },
    [getResponse, setMessages],
  );

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      if (currMsg.trim()) {
        const nextQuestion = currMsg;
        setCurrMsg("");
        await askQuestion(nextQuestion);
      }
    },
    [askQuestion, currMsg],
  );

  return (
    <section className="ask-desk" aria-labelledby="ask-heading">
      <div className="ask-letterhead">
        <div>
          <p className="ask-imprint"><Feather size={13} aria-hidden="true" /> Portfolio AI</p>
          <h2 id="ask-heading">Ask <em>Vedant.</em></h2>
        </div>
      </div>

      <div className="ask-fact">
        <div><span>Field note</span><p aria-live="polite">{funFacts[factIndex]}</p></div>
        <button type="button" aria-label="Next fact about Vedant"
          onClick={() => setFactIndex(index => (index + 1) % funFacts.length)}>
          <RotateCw size={15} aria-hidden="true" />
        </button>
      </div>

      <div ref={chatboxRef} data-lenis-prevent role="log" aria-live="polite"
        aria-busy={isAutoIntroTyping || isLoading} aria-label="Conversation with Vedant’s assistant"
        className="ask-transcript" tabIndex={0}>
        {messages.length === 0 ? (
          <div className="ask-exchange">
            <p className="ask-question">{AUTO_QUESTION}</p>
            <div className="ask-answer">{autoAnswerText}{!autoAnswerDone && <span className="ask-caret" />}</div>
          </div>
        ) : messages.map(({ id, question, answer }) => (
          <div className="ask-exchange" key={id}>
            <p className="ask-question">{question}</p>
            <div className="ask-answer">
              {answer === "Thinking..." ? <span className="ask-thinking">Thinking…</span>
                : <div dangerouslySetInnerHTML={{ __html: answer }} />}
            </div>
          </div>
        ))}
      </div>

      <div className="ask-compose">
        <div className="ask-prompts" aria-label="Suggested questions" role="group">
          {starterQuestions.map(([label, question]) => (
            <button key={label} type="button" onClick={() => askQuestion(question)} disabled={isLoading}
              aria-label={question}>{label} <ArrowUpRight size={11} aria-hidden="true" /></button>
          ))}
        </div>
        <form onSubmit={handleSubmit}>
          <input value={currMsg} type="text" placeholder="Ask me anything..." aria-label="Ask me anything..."
            maxLength={1000} onChange={event => setCurrMsg(event.target.value)} />
          <button type="submit" disabled={isLoading || !currMsg.trim()} aria-label="Send message">
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>
        <div className="ask-links">
          <a href="https://www.linkedin.com/in/kharevedant05/" target="_blank" rel="noreferrer">LinkedIn</a>
          <a href="https://github.com/KhareV" target="_blank" rel="noreferrer">GitHub</a>
          <a href="mailto:kharevedant05@gmail.com">Email</a>
        </div>
      </div>
    </section>
  );
};

export default memo(ChatBox);

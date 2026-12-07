/**
 * Built-in sample study material used when the user clicks
 * "Load sample document". Written as a short, definition-rich chapter so the
 * demo engine (flashcards / quiz / summary extraction) produces excellent,
 * realistic output, with no backend required.
 */

export const SAMPLE_DOCUMENT_NAME = "FSD_Unit1_Introduction.txt";

export const SAMPLE_DOCUMENT_TITLE = "Introduction to Full Stack Development";

export const SAMPLE_DOCUMENT = `Introduction to Full Stack Development

Full stack development is the practice of building both the front-end and the back-end of a web application. A full stack developer understands how every layer of an application works together, from the user interface in the browser to the database on the server. This chapter introduces the essential technologies of the modern web and explains how they connect to each other.

The Three Layers of a Web Application

Every web application has three major parts. The front-end is the part of the application that users see and interact with inside their browser. The back-end is the hidden engine that processes requests, applies business rules, and talks to the database. The database is an organised collection of structured information that is stored electronically and can be searched, updated, and analysed. Understanding how these three layers communicate is the first step towards becoming a complete developer.

Front-End Technologies

HTML is the standard markup language used to structure content on the web. Every button, heading, and image on a website is placed in the page using HTML elements. CSS is a stylesheet language that controls the presentation, colours, spacing, and layout of web pages. With CSS, developers can create responsive designs that adapt beautifully to phones, tablets, and large desktop screens. Responsive design is an approach that makes web pages look good and work well on every screen size.

JavaScript is a programming language that adds interactivity and dynamic behaviour to websites. Without JavaScript, a web page would be static and could not react to clicks, form submissions, or keyboard input. React is a popular JavaScript library for building reusable user interface components. React allows developers to compose complex screens from small, independent pieces, which makes large applications easier to maintain and faster to develop.

Back-End Technologies

Node.js is a JavaScript runtime that allows developers to run JavaScript on the server. Because both the front-end and the back-end can use the same language, teams move faster and share code more easily. Express.js is a minimal back-end framework used to build REST APIs and web servers with Node.js. A REST API is an interface that allows the front-end and the back-end to communicate over HTTP using simple JSON data. JSON is a lightweight text format for exchanging structured data between systems.

Databases and Data Management

Applications must remember information, and that is where databases come in. SQL is a query language used to create, read, update, and delete data in relational databases such as MySQL and PostgreSQL. MongoDB is a NoSQL database that stores data in flexible, JSON-like documents instead of rigid tables. The four basic operations on stored data are known as CRUD, which stands for Create, Read, Update, and Delete. Good data modelling decides how fast, safe, and scalable an application will be.

Security and Authentication

Security is a responsibility of every layer of the application. Authentication is the process of verifying the identity of a user before granting access to the system. Authorization determines what an authenticated user is allowed to do, such as reading results or editing content. JWT is a signed token that is commonly used to keep a user logged in securely across requests. Validation means checking every piece of user input on both the client and the server before it is processed, which protects applications from malicious data.

Generative AI in Modern Applications

Generative AI refers to artificial intelligence models that can produce new text, images, or code in response to natural language prompts. Large language models are trained on huge amounts of text and can answer questions, summarise documents, and generate study material. An AI chatbot is a program that converses with users in natural language and can be embedded into websites to provide instant help. Retrieval-Augmented Generation is a technique that grounds the answers of a language model in the specific documents supplied by the user, which makes the responses accurate and trustworthy. AI APIs allow web developers to add these intelligent features without training their own models.

Deployment and Version Control

Deployment is the process of making an application available on the internet for real users. Cloud platforms such as Vercel, Netlify, and AWS host applications and keep them running reliably around the world. Git is a version control system that records every change made to the source code, and GitHub is a platform where teams store Git repositories, review each other's work, and collaborate safely.

Why Full Stack Skills Matter

Full stack developers are valuable because they can see the whole picture of a product. They understand how a design decision on the front-end affects the database schema on the back-end, and how a slow query can ruin the user experience. Sustainable Development Goal 4 promotes inclusive and quality education for everyone, and web technology supports it by giving learners free access to interactive study tools anywhere in the world. By mastering these technologies step by step, students can build applications that solve real social and environmental problems.`;

/**
 * Mock lecture transcript used by the "Lecture Recording" dropzone.
 * A realistic transcription so the Study Notes flow can be demonstrated
 * end-to-end without any real speech-to-text backend.
 */
export const MOCK_TRANSCRIPT_TITLE = "lecture_12_effective_study_habits.mp3";

export const MOCK_TRANSCRIPT = `Good morning everyone, welcome to lecture twelve. Today we are talking about effective study habits and how you can use technology to learn smarter.

The first technique is active recall. Active recall means testing yourself on the material instead of simply reading it again. Research shows that self-testing strengthens memory far more than passive review. Flashcards are the simplest tool for practising active recall every day.

The second technique is spaced repetition. Spaced repetition is a schedule where you review a topic after increasing gaps of time, for example after one day, then three days, then one week. This timing fights the forgetting curve and moves knowledge into long-term memory.

The third technique is elaboration. Elaboration is the habit of explaining a concept in your own words and connecting it to something you already know. When you can teach an idea to a friend, you have truly understood it.

Finally, manage your attention. Study in focused blocks of twenty five minutes with short breaks in between, a method known as the Pomodoro technique. Remove notifications during a focus block, and keep one notebook where you summarise each session in three bullet points.

To summarise, test yourself often, space out your reviews, explain ideas in your own words, and protect your focus time. These four habits will improve results in every subject. Thank you, and see you in the next lecture.`;

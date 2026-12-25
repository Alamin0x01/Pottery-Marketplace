# Mati assistant

Open the customer shop and choose মাটি সহকারী. Guests and signed-in customers use the same public catalogue. No chat sign-in or additional service is required.

## Demo questions

- ৫০০ টাকার মধ্যে কী আছে?
- মাটির কলসের দাম কত?
- What is the price and stock of Terracotta Clay Pot?
- How do I clean a clay pot?
- কীভাবে মাটির পাত্র তৈরি হয়?
- How do I order?

Click a product card to open the shop listing. Reopen the chat to continue. A follow-up such as “What is its price?” can refer to the last single product result or the open product. Clear removes the conversation from this tab. Only the last twelve turns stay in component memory.

## Retrieval and generation

POST /api/chat accepts a question of 1–400 characters and an optional productId. The backend matches Bengali and English phrases and normalizes Bengali digits. Product lookup uses the public Firestore-backed catalogue, checking up to 48 available products sorted by price for budget searches or newest otherwise. Up to three matching cards are shown. Unrecognized names, compound constraints and questions outside the small phrase dictionary may be missed. This is keyword retrieval without embeddings.

The bilingual knowledge base lives in backend/src/services/potteryGuide.js. Topics cover making pottery, care, terracotta, usage precautions and ordering. Edit the entries there and rerun the backend tests when changing the text.

The Gemini writer receives a language and retrieved public product attributes or a guide excerpt. It does not receive the raw question, account, images, prices, stock, orders or previous messages. Generated summaries can be imperfect. Prices, quantities and links come directly from the API. Usage precautions are returned verbatim. Look for the Gemini label when a generated summary was used.

The server uses the same GEMINI_API_KEY as listing generation. Without a key, after a timeout or when the chat quota is exhausted, the API returns catalogue facts or the matching guide directly. Limits are ten requests per IP per minute per API instance and thirty Gemini chat attempts per UTC day per Firestore database. The latter is a separate counter from listing generation. Firestore reads still count against project quotas.

Run npm test in backend, web and admin, and npm run build in web. The submissions emulator test also checks Chat after an order changes stock.

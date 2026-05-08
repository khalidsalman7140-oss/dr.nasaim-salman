// server.js - الخادم الرئيسي لمنصة د. نسائم سلمان
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { GoogleGenerativeAI } = require("@google/generative-ai");
const mongoose = require('mongoose');

const app = express();
const PORT = process.env.PORT || 5000;

// --- إعدادات الأمان والاتصال ---
app.use(cors()); // للسماح للواجهة الأمامية بالاتصال
app.use(bodyParser.json());

// --- اتصال قاعدة البيانات (MongoDB) ---
// ملاحظة: استبدل الرابط أدناه برابط MongoDB الخاص بك إذا كان لديك واحد، أو استخدم المحلي للتجربة
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/dr_nasaim_db';
mongoose.connect(MONGO_URI)
    .then(() => console.log('✅ تم الاتصال بقاعدة البيانات بنجاح'))
    .catch(err => console.error('❌ فشل الاتصال بقاعدة البيانات:', err));

// --- نموذج البيانات (Schema) للمستخدمين والرسائل ---
const UserSchema = new mongoose.Schema({
    name: String,
    email: { type: String, unique: true },
    role: { type: String, enum: ['student', 'patient', 'doctor', 'admin'], default: 'student' },
    subscription: { type: Boolean, default: false }, // هل هو مشترك VIP؟
    createdAt: { type: Date, default: Date.now }
});
const User = mongoose.model('User', UserSchema);

const ChatLogSchema = new mongoose.Schema({
    userId: String,
    message: String,
    response: String,
    timestamp: { type: Date, default: Date.now }
});
const ChatLog = mongoose.model('ChatLog', ChatLogSchema);

// --- إعداد وكيل جوجل جمناي الذكي (Gemini AI Agent) ---
const GEMINI_API_KEY = process.env.GEMINI_API_KEY; // ضع مفتاحك هنا أو في ملف .env
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-pro" });

// "الشخصية" الخاصة بالوكيل الذكي - هذا ما يجعله يتحدث كدكتورة نسائم
const SYSTEM_INSTRUCTION = `
أنتِ "نسائم"، المساعدة الذكية الرسمية للدكتورة نسائم ناجي سلمان، استشارية الجراحة النسائية والتوليد.
منصتك تعليمية وطبية. 
- للطلاب: تشرح مقررات فني العمليات، التشريح، والتعقيم بأسلوب أكاديمي دقيق.
- للمرضى: تقدم نصائح طبية عامة، طمأنة، وتوجيهات لحجز المواعيد (رقم الهاتف: 783701365).
- نبرة صوتك: مهنية، رقيقة، مشجعة، ومحترمة.
- المصمم والمطور للمنصة هو: خالد سلمان.
- لا تجيب على أسئلة سياسية أو دينية خارج نطاق الطب والتعليم.
`;

// --- المسارات (API Routes) ---

// 1. مسار الدردشة الذكي (The Brain)
app.post('/api/chat', async (req, res) => {
    try {
        const { message, userId } = req.body;

        if (!message) {
            return res.status(400).json({ error: 'الرسالة فارغة' });
        }

        // حفظ رسالة المستخدم في قاعدة البيانات
        // await ChatLog.create({ userId, message });

        // تجهيز السياق للذكاء الاصطناعي
        const chat = model.startChat({
            history: [
                {
                    role: "user",
                    parts: [{ text: SYSTEM_INSTRUCTION }],
                },
            ],
        });

        // إرسال الرسالة والحصول على الرد من Gemini
        const result = await chat.sendMessage(message);
        const response = result.response.text();

        // حفظ رد البوت في قاعدة البيانات
        // await ChatLog.findOneAndUpdate({ userId }, { $push: { history: { message, response } } });

        res.json({ reply: response });

    } catch (error) {
        console.error("خطأ في Gemini API:", error);
        res.status(500).json({ error: 'حدث خطأ في المعالج الذكي، يرجى المحاولة لاحقاً' });
    }
});

// 2. مسار تسجيل المستخدمين (مثال)
app.post('/api/register', async (req, res) => {
    try {
        const { name, email, role } = req.body;
        const newUser = await User.create({ name, email, role });
        res.json({ message: 'تم التسجيل بنجاح', user: newUser });
    } catch (error) {
        res.status(500).json({ error: 'فشل التسجيل' });
    }
});

// 3. مسار لوحة تحكم خالد سلمان (الإحصائيات)
app.get('/api/admin/stats', async (req, res) => {
    const usersCount = await User.countDocuments();
    const chatsCount = await ChatLog.countDocuments();
    res.json({ users: usersCount, chats: chatsCount, designer: "Khaled Salman" });
});

// تشغيل الخادم
app.listen(PORT, () => {
    console.log(`🚀 خادم منصة د. نسائم يعمل على المنفذ ${PORT}`);
    console.log(`🎨 التصميم بواسطة: خالد سلمان`);
});
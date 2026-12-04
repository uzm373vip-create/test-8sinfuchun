// =====================================
// 1. SUPABASE SOZLAMALARI
// =====================================

const SUPABASE_URL = "sb_publishable_AeoUlNajloxl5xndiOnTaw_pcjFFqJu";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_SENING_HAQIQIY_KALITING";

const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

// =====================================
// 2. UMUMIY O'ZGARUVCHILAR
// =====================================

let questions = [];
let student = JSON.parse(localStorage.getItem("historyProfile") || "null");
let session = JSON.parse(localStorage.getItem("historySession") || "null");

let currentQuestion = 0;
let selectedAnswer = null;
let adminUser = null;

// =====================================
// 3. SAHIFANI ALMASHTIRISH
// =====================================

function showPage(id) {
    document.querySelectorAll(".page").forEach(page => {
        page.classList.add("hidden");
    });

    document.getElementById(id).classList.remove("hidden");
}

function goHome() {
    showPage("loginPage");
    updateStudentView();
}

function updateStudentView() {
    const nameForm = document.getElementById("nameForm");
    const savedProfile = document.getElementById("savedProfile");
    const userBar = document.getElementById("userBar");

    if (student) {
        nameForm.classList.add("hidden");
        savedProfile.classList.remove("hidden");

        document.getElementById("welcomeText").textContent =
            "Xush kelibsiz, " + student.ism + " " + student.familya;

        userBar.textContent = student.ism + " " + student.familya;
    } else {
        nameForm.classList.remove("hidden");
        savedProfile.classList.add("hidden");
        userBar.textContent = "";
    }
}

// =====================================
// 4. SAVOLLARNI SUPABASE'DAN OLISH
// =====================================

async function loadQuestions() {
    const { data, error } = await db
        .from("questions")
        .select("*")
        .order("id", { ascending: true });

    if (error) {
        alert("Savollarni yuklashda xato: " + error.message);
        return false;
    }

    if (!data || data.length !== 20) {
        alert("Bazaga aynan 20 ta savol joylashtirilishi kerak!");
        return false;
    }

    questions = data.map(q => ({
        id: q.id,
        q: q.question,
        img: q.image,
        a: [q.answer1, q.answer2, q.answer3],
        correct: q.correct_index
    }));

    document.getElementById("totalQuestions").textContent =
        questions.length;

    return true;
}

// =====================================
// 5. TESTNI BOSHLASH
// =====================================

async function startTest() {
    if (!student) {
        const ism = document.getElementById("ism").value.trim();
        const familya = document.getElementById("familya").value.trim();

        if (!ism || !familya) {
            alert("Ism va familiyangizni kiriting!");
            return;
        }

        student = { ism, familya };
        localStorage.setItem("historyProfile", JSON.stringify(student));
    }

    const loaded = await loadQuestions();

    if (!loaded) return;

    const studentId = crypto.randomUUID();

    const { error } = await db
        .from("students")
        .insert({
            id: studentId,
            ism: student.ism,
            familya: student.familya
        });

    if (error) {
        alert("O‘quvchini saqlashda xato: " + error.message);
        return;
    }

    session = {
        id: studentId,
        answers: [],
        currentQuestion: 0,
        status: "started"
    };

    localStorage.setItem("historySession", JSON.stringify(session));

    currentQuestion = 0;
    updateStudentView();

    showPage("quizPage");
    loadQuestion();
}

// =====================================
// 6. SAVOLNI CHIQARISH
// =====================================

function loadQuestion() {
    if (currentQuestion >= questions.length) {
        finishTest();
        return;
    }

    selectedAnswer = null;

    const q = questions[currentQuestion];

    document.getElementById("questionNumber").textContent =
        (currentQuestion + 1) + " / " + questions.length;

    const percent = ((currentQuestion + 1) / questions.length) * 100;

    document.getElementById("progressText").textContent =
        Math.round(percent) + "%";

    document.getElementById("progressBar").style.width = percent + "%";

    document.getElementById("questionImage").textContent = q.img || "🏛️";
    document.getElementById("questionText").textContent = q.q;

    document.getElementById("answerStatus").textContent =
        "Javobni tanlang";

    const box = document.getElementById("answers");
    box.innerHTML = "";

    q.a.forEach((answer, index) => {
        const button = document.createElement("button");

        button.className = "answer";
        button.textContent =
            String.fromCharCode(65 + index) + ". " + answer;

        button.onclick = () => chooseAnswer(index);

        box.appendChild(button);
    });

    const nextBtn = document.getElementById("nextBtn");

    nextBtn.disabled = true;
    nextBtn.textContent =
        currentQuestion === questions.length - 1
            ? "Natijani ko‘rish →"
            : "Keyingi →";

    const oldAnswer = session.answers[currentQuestion];

    if (oldAnswer !== undefined) {
        chooseAnswer(oldAnswer);
    }
}

// =====================================
// 7. JAVOBNI TANLASH
// =====================================

function chooseAnswer(index) {
    if (selectedAnswer !== null) return;

    selectedAnswer = index;

    const q = questions[currentQuestion];
    const buttons = document.querySelectorAll(".answer");

    buttons.forEach((button, i) => {
        button.disabled = true;

        if (i === q.correct) {
            button.classList.add("correct");
            button.textContent += " ✓";
        }

        if (i === index && index !== q.correct) {
            button.classList.add("wrong");
            button.textContent += " ✕";
        }
    });

    document.getElementById("answerStatus").textContent =
        index === q.correct ? "To‘g‘ri javob!" : "Noto‘g‘ri javob!";

    session.answers[currentQuestion] = index;
    localStorage.setItem("historySession", JSON.stringify(session));

    document.getElementById("nextBtn").disabled = false;
}

// =====================================
// 8. KEYINGI SAVOL
// =====================================

function nextQuestion() {
    if (selectedAnswer === null) return;

    currentQuestion++;

    session.currentQuestion = currentQuestion;
    localStorage.setItem("historySession", JSON.stringify(session));

    if (currentQuestion >= questions.length) {
        finishTest();
    } else {
        loadQuestion();
    }
}

// =====================================
// 9. BAHONI HISOBLASH
// =====================================

function calculateGrade(correct) {
    if (correct <= 7) return 2;
    if (correct <= 11) return 3;
    if (correct <= 16) return 4;
    return 5;
}

// =====================================
// 10. TESTNI YAKUNLASH
// =====================================

async function finishTest() {
    if (session.status === "finished") {
        showResult(session.result);
        return;
    }

    const correct = questions.filter((q, index) => {
        return session.answers[index] === q.correct;
    }).length;

    const wrong = questions.length - correct;
    const grade = calculateGrade(correct);

    const { error } = await db
        .from("results")
        .insert({
            student_id: session.id,
            correct_count: correct,
            wrong_count: wrong,
            grade: grade
        });

    if (error) {
        alert("Natijani saqlashda xato: " + error.message);
        return;
    }

    const result = {
        ism: student.ism,
        familya: student.familya,
        correct: correct,
        wrong: wrong,
        grade: grade
    };

    session.status = "finished";
    session.result = result;

    localStorage.setItem("historySession", JSON.stringify(session));

    showResult(result);
}

// =====================================
// 11. NATIJANI KO'RSATISH
// =====================================

function showResult(result) {
    showPage("resultPage");

    document.getElementById("resultName").textContent =
        result.ism + " " + result.familya;

    document.getElementById("correctCount").textContent = result.correct;
    document.getElementById("rightCount").textContent = result.correct;
    document.getElementById("wrongCount").textContent = result.wrong;
    document.getElementById("grade").textContent = result.grade;

    let message = "";

    if (result.grade === 5) {
        message = "Ajoyib! Juda yaxshi natija!";
    } else if (result.grade === 4) {
        message = "Yaxshi! Yana biroz harakat qiling!";
    } else if (result.grade === 3) {
        message = "Yomon emas. Ko‘proq tayyorlaning!";
    } else {
        message = "Yana tayyorlanib, qayta urinib ko‘ring!";
    }

    document.getElementById("resultMessage").textContent = message;
}

// =====================================
// 12. QAYTA TEST ISHLASH
// =====================================

async function retakeTest() {
    await startTest();
}

// =====================================
// 13. O'QUVCHI MA'LUMOTINI TOZALASH
// =====================================

function forgetStudent() {
    if (!confirm("Boshqa o‘quvchi sifatida kirishni xohlaysizmi?")) {
        return;
    }

    localStorage.removeItem("historyProfile");
    localStorage.removeItem("historySession");

    student = null;
    session = null;

    updateStudentView();
    showPage("loginPage");
}

// =====================================
// 14. ADMIN LOGIN
// =====================================

function showAdminLogin() {
    showPage("adminLoginPage");
}

async function adminLogin() {
    const email = document.getElementById("adminEmail").value.trim();
    const password = document.getElementById("adminPassword").value;

    const { data, error } = await db.auth.signInWithPassword({
        email: email,
        password: password
    });

    if (error) {
        document.getElementById("adminError").textContent =
            "Email yoki parol noto‘g‘ri!";
        return;
    }

    adminUser = data.user;

    showPage("adminPage");
    await loadAdminData();
}

// =====================================
// 15. ADMIN MA'LUMOTLARI
// =====================================

async function loadAdminData() {
    const { data: students, error: studentError } = await db
        .from("students")
        .select("*")
        .order("created_at", { ascending: false });

    const { data: results, error: resultError } = await db
        .from("results")
        .select("*");

    if (studentError || resultError) {
        alert("Ma’lumotlarni olishda xato. Admin loginini tekshiring.");
        return;
    }

    const resultMap = {};

    results.forEach(r => {
        resultMap[r.student_id] = r;
    });

    document.getElementById("totalStudents").textContent =
        students.length;

    document.getElementById("finishedStudents").textContent =
        results.length;

    document.getElementById("totalQuestions").textContent =
        questions.length;

    const table = document.getElementById("studentsTable");
    table.innerHTML = "";

    if (students.length === 0) {
        table.innerHTML =
            '<tr><td colspan="7">Hozircha o‘quvchilar yo‘q</td></tr>';
        return;
    }

    students.forEach(s => {
        const result = resultMap[s.id];

        const row = document.createElement("tr");

        const values = [
            s.ism,
            s.familya,
            new Date(s.created_at).toLocaleString("uz-UZ"),
            result ? "Test tugatildi" : "Test boshlandi",
            result ? result.correct_count : "-",
            result ? result.wrong_count : "-",
            result ? result.grade : "-"
        ];

        values.forEach(value => {
            const td = document.createElement("td");
            td.textContent = value;
            row.appendChild(td);
        });

        table.appendChild(row);
    });

    await loadQuestionsList();
}

// =====================================
// 16. ADMIN CHIQISH
// =====================================

async function adminLogout() {
    await db.auth.signOut();
    adminUser = null;
    showPage("loginPage");
    updateStudentView();
}

// =====================================
// 17. SAVOL QO'SHISH / TAHRIRLASH
// =====================================

async function saveQuestion() {
    const question = document.getElementById("newQuestion").value.trim();
    const image = document.getElementById("newImage").value.trim() || "🏛️";

    const answer1 = document.getElementById("answer1").value.trim();
    const answer2 = document.getElementById("answer2").value.trim();
    const answer3 = document.getElementById("answer3").value.trim();

    const correct_index =
        Number(document.getElementById("correctAnswer").value);

    const editId = document.getElementById("editId").value;

    if (!question || !answer1 || !answer2 || !answer3) {
        alert("Barcha maydonlarni to‘ldiring!");
        return;
    }

    const item = {
        question,
        image,
        answer1,
        answer2,
        answer3,
        correct_index
    };

    let response;

    if (editId) {
        response = await db
            .from("questions")
            .update(item)
            .eq("id", Number(editId));
    } else {
        if (questions.length >= 20) {
            alert("20 ta savol mavjud. Yangi savol qo‘shish uchun avval bittasini o‘chiring.");
            return;
        }

        response = await db
            .from("questions")
            .insert(item);
    }

    if (response.error) {
        alert("Savolni saqlashda xato: " + response.error.message);
        return;
    }

    alert("Savol saqlandi!");

    clearQuestionForm();
    await loadQuestions();
    await loadQuestionsList();
}

// =====================================
// 18. SAVOLLAR RO'YXATI
// =====================================

async function loadQuestionsList() {
    const { data, error } = await db
        .from("questions")
        .select("*")
        .order("id", { ascending: true });

    if (error) {
        alert("Savollarni olishda xato: " + error.message);
        return;
    }

    questions = data.map(q => ({
        id: q.id,
        q: q.question,
        img: q.image,
        a: [q.answer1, q.answer2, q.answer3],
        correct: q.correct_index
    }));

    document.getElementById("totalQuestions").textContent =
        questions.length;

    const list = document.getElementById("questionsList");
    list.innerHTML = "";

    data.forEach((q, index) => {
        const item = document.createElement("div");
        item.className = "question-item";

        const title = document.createElement("p");
        title.textContent = (index + 1) + ". " + q.question;

        const answer = document.createElement("p");
        answer.textContent = "To‘g‘ri javob: " +
            [q.answer1, q.answer2, q.answer3][q.correct_index];

        const edit = document.createElement("button");
        edit.className = "secondary";
        edit.textContent = "Tahrirlash";
        edit.onclick = () => editQuestion(q);

        const remove = document.createElement("button");
        remove.className = "secondary";
        remove.textContent = "O‘chirish";
        remove.onclick = () => deleteQuestion(q.id);

        item.append(title, answer, edit, remove);
        list.appendChild(item);
    });
}

// =====================================
// 19. SAVOLNI TAHRIRLASH
// =====================================

function editQuestion(q) {
    document.getElementById("editId").value = q.id;
    document.getElementById("newQuestion").value = q.question;
    document.getElementById("newImage").value = q.image || "";
    document.getElementById("answer1").value = q.answer1;
    document.getElementById("answer2").value = q.answer2;
    document.getElementById("answer3").value = q.answer3;
    document.getElementById("correctAnswer").value = q.correct_index;

    document.getElementById("newQuestion").scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}

// =====================================
// 20. SAVOLNI O'CHIRISH
// =====================================

async function deleteQuestion(id) {
    if (questions.length <= 20) {
        alert("Testda 20 ta savol bo‘lishi kerak. Savolni o‘chirish o‘rniga tahrirlashingiz mumkin.");
        return;
    }

    if (!confirm("Bu savol o‘chirilsinmi?")) return;

    const { error } = await db
        .from("questions")
        .delete()
        .eq("id", id);

    if (error) {
        alert("O‘chirishda xato: " + error.message);
        return;
    }

    await loadQuestions();
    await loadQuestionsList();
}

// =====================================
// 21. FORMANI TOZALASH
// =====================================

function clearQuestionForm() {
    document.getElementById("editId").value = "";
    document.getElementById("newQuestion").value = "";
    document.getElementById("newImage").value = "";
    document.getElementById("answer1").value = "";
    document.getElementById("answer2").value = "";
    document.getElementById("answer3").value = "";
    document.getElementById("correctAnswer").value = "0";
}

// =====================================
// 22. SAYTNI ISHGA TUSHIRISH
// =====================================

async function init() {
    updateStudentView();

    const { data } = await db.auth.getSession();

    if (data.session) {
        adminUser = data.session.user;
        showPage("adminPage");
        await loadQuestions();
        await loadAdminData();
        return;
    }

    if (session && session.status === "finished") {
        showResult(session.result);
        return;
    }

    if (session && session.status === "started" && student) {
        const loaded = await loadQuestions();

        if (loaded) {
            currentQuestion = session.currentQuestion || 0;
            showPage("quizPage");
            loadQuestion();
            return;
        }
    }

    showPage("loginPage");
}

init();
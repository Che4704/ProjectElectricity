
// ================= REGISTER =================
async function register(){
    let username = document.getElementById("reg_username").value.trim();
    let email    = document.getElementById("reg_email").value.trim();
    let pass     = document.getElementById("reg_pass").value;
    let confirm  = document.getElementById("reg_confirm").value;

    if(!username || !email || !pass || !confirm)
        return alert("กรุณากรอกข้อมูลให้ครบ");

    if(pass !== confirm)
        return alert("รหัสผ่านไม่ตรงกัน!");

    try {
        // สมัครสมาชิกผ่าน Firebase Authentication
        let userCredential = await auth.createUserWithEmailAndPassword(email, pass);
        let user = userCredential.user;

        // บันทึก Username ลง Firestore
        await db.collection("users").doc(user.uid).set({
            username: username,
            email: email,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        await auth.signOut();

        alert("สมัครสมาชิกสำเร็จ 🎉");
        window.location.href = "Login.html";

    } catch(error) {
        console.error(error);

        if(error.code === "auth/email-already-in-use")
            alert("อีเมลนี้มีบัญชีแล้ว");
        else if(error.code === "auth/invalid-email")
            alert("รูปแบบอีเมลไม่ถูกต้อง");
        else if(error.code === "auth/weak-password")
            alert("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
        else
            alert("สมัครสมาชิกไม่สำเร็จ: " + error.message);
    }
}


// ================= LOGIN =================
async function login(){
    let email = document.getElementById("log_user").value.trim();
    let pass  = document.getElementById("log_pass").value;

    if(!email || !pass)
        return alert("กรุณากรอกอีเมลและรหัสผ่าน");

    try {
        await auth.signInWithEmailAndPassword(email, pass);

        alert("เข้าสู่ระบบสำเร็จ ✔");
        window.location.href = "../home.html";

    } catch(error) {
        console.error(error);

        if(error.code === "auth/invalid-credential" ||
           error.code === "auth/wrong-password" ||
           error.code === "auth/user-not-found") {
            alert("อีเมลหรือรหัสผ่านไม่ถูกต้อง ❌");
        } else {
            alert("เข้าสู่ระบบไม่สำเร็จ: " + error.message);
        }
    }
}



// ================= CHECK LOGIN =================
function checkLogin() {
    auth.onAuthStateChanged(async (user) => {
        if (!user) {

    // ตรวจสอบว่าเป็นการออกจากระบบโดยผู้ใช้เองหรือไม่
    const manualLogout = sessionStorage.getItem("manualLogout");

    if (manualLogout === "true") {
        sessionStorage.removeItem("manualLogout");
    } else {
        alert("กรุณาเข้าสู่ระบบก่อน");
    }

    window.location.href = "หน้าเว็บไซต์/Login.html";
    return;
}

        try {
            // ดึง Username จาก Firestore
            const userDoc = await db.collection("users")
                                    .doc(user.uid)
                                    .get();

            const showUser = document.getElementById("showUser");

            if (showUser) {
                if (userDoc.exists) {
                    showUser.innerText =
                        userDoc.data().username || user.email;
                } else {
                    showUser.innerText = user.email;
                }
            }

           // โหลดข้อมูลเดือนล่าสุดจาก Firestore
        if (typeof loadLatestMonth === "function") {
            await loadLatestMonth();
        }

        // โหลดกราฟหลังจากโหลดข้อมูลเดือนล่าสุดแล้ว
        if (typeof drawChart === "function") {
            await drawChart();
        }

        } catch (error) {
            console.error("ตรวจสอบผู้ใช้ไม่สำเร็จ:", error);
        }
    });
}



// ================= LOGOUT =================
async function logout() {
    try {
        // ระบุว่าผู้ใช้เป็นผู้กดออกจากระบบเอง
        sessionStorage.setItem("manualLogout", "true");

        await auth.signOut();

        window.location.href = "หน้าเว็บไซต์/Login.html";

    } catch (error) {
        sessionStorage.removeItem("manualLogout");

        console.error(error);
        alert("ออกจากระบบไม่สำเร็จ");
    }
}


// ================= LOCAL DATA PER USER =================
function getUserData(email,key){
    let users = JSON.parse(localStorage.getItem("userData")) || {};
    return users[email]?.[key] || [];
}

function saveUserData(email,key,value){
    let users = JSON.parse(localStorage.getItem("userData")) || {};
    if(!users[email]) users[email]={};
    users[email][key] = value;
    localStorage.setItem("userData",JSON.stringify(users));
}

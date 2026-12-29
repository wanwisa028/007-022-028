# Mini Project: ระบบสั่งอาหารออนไลน์ (Online Food Ordering System)

## ไฟล์ในโปรเจกต์
- `index.html` หน้า 1: หน้าหลัก แสดงส่วนลด โปรโมชั่น และเมนูแนะนำ
- `order.html` หน้า 2: หน้าสั่งซื้อ (เลือกเมนูจาก `Category`/`Food`, กรอกข้อมูล `Customer`, บันทึก `Orders` และ `OrderDetail`) และส่วนตรวจสอบข้อมูลทั้ง 5 ตาราง
- `help.html` หน้า 3: หน้าช่วยเหลือ วิธีสั่งซื้อ คำแนะนำ คำถามที่พบบ่อย (FAQ) และช่องทาง/ฟอร์มติดต่อเรา
- `style.css` รูปแบบและการจัดหน้าจอ (ใช้ร่วมกันทั้ง 3 หน้า)
- `script.js` จัดการข้อมูลจำลองทั้ง 5 ตาราง ตะกร้า โค้ดส่วนลด ฟอร์มสั่งซื้อ และฟอร์มติดต่อเรา (บันทึกด้วย `localStorage`)

## โครงสร้างฐานข้อมูล (ตรงตามแผนภาพ ER Diagram)
1. **Customer**
   - `Customer_ID` (`Int`, PK)
   - `Name` (`String`)
   - `Phone` (`Int` — หมายเหตุ: ในฝั่ง Frontend เก็บเป็นตัวเลขล้วนแบบ string เพื่อไม่ให้เลข `0` นำหน้าเบอร์โทรไทยหายไป)
   - `Address` (`String`)
2. **Category**
   - `Category_ID` (`Int`, PK)
   - `CategoryName` (`String`)
3. **Food**
   - `Food_ID` (`Int`, PK)
   - `Category_ID` (`Int`, FK → `Category.Category_ID`)
   - `FoodName` (`String`)
   - `Price` (`Float`)
4. **Orders**
   - `Order_ID` (`Int`, PK)
   - `Customer_ID` (`Int`, FK → `Customer.Customer_ID`)
   - `OrderDate` (`Date`, รูปแบบ `YYYY-MM-DD`)
   - `TotalAmount` (`Int`)
5. **OrderDetail**
   - `OrderDetail_ID` (`Int`, PK)
   - `Order_ID` (`Int`, FK → `Orders.Order_ID`)
   - `Food_ID` (`Int`, FK → `Food.Food_ID`)
   - `UnitPrice` (`Float`)

### ความสัมพันธ์
- `Customer` 1 : M `Orders`
- `Orders` 1 : M `OrderDetail`
- `Food` 1 : M `OrderDetail`
- `Category` 1 : M `Food`

> เนื่องจากตาราง `OrderDetail` ในแผนภาพไม่มีคอลัมน์ `Quantity` ระบบจึงบันทึกอาหาร 1 ชิ้นต่อ 1 แถวใน `OrderDetail` และคำนวณส่วนลดโปรโมชั่นฝั่ง Frontend เพื่อหักลงใน `Orders.TotalAmount` (`Int`) โดยไม่เพิ่มคอลัมน์นอกเหนือจากแผนภาพ

## โค้ดส่วนลดตัวอย่าง (Frontend Helper)
- `AROY10`: ลด 10% (สูงสุด ฿50) เมื่อสั่งอาหารครบ ฿100
- `FREE30`: ลดทันที ฿30 เมื่อสั่งอาหารครบ ฿150
- `COMBO20`: ลด ฿20 เมื่อสั่งอาหาร (`Category_ID` 1, 2) คู่กับเครื่องดื่ม (`Category_ID` 3) ครบ ฿80

## วิธีทดลอง
เปิด `index.html` ด้วยเว็บเบราว์เซอร์:
1. เลือกโค้ดส่วนลดหรือเพิ่มเมนูแนะนำจาก **หน้าหลัก (`index.html`)**
2. ไปที่ **หน้าสั่งซื้ออาหาร (`order.html`)** กรอกข้อมูล `Customer` (`Name`, `Phone`, `Address`) แล้วกดบันทึกเพื่อเพิ่มข้อมูลลง `Customer`, `Orders` และ `OrderDetail` และตรวจดูข้อมูลในแท็บทั้ง 5 ตารางด้านล่าง
3. เปิด **หน้าช่วยเหลือ & ติดต่อ (`help.html`)** เพื่อดูคำอธิบายการใช้งาน คำถามที่พบบ่อย และส่งข้อความติดต่อเรา

## ข้อจำกัด
เว็บไซต์นี้เป็น Frontend Only ใช้ข้อมูลตัวอย่างและ `localStorage` เพื่อจำลองการทำงาน ไม่มีระบบสมาชิก การชำระเงินจริง หรือฐานข้อมูลบนเซิร์ฟเวอร์

# 두근부산

20대 부산 거주자를 위한 로테이션 소개팅 실습 서비스입니다.

- 공개 서비스: https://dugeun-busan-rotation.workspace-265627.chatgpt.site
- 참가자 신청, 라운드 타이머, 개인 메모, 호감 선택, 상호 매칭
- 진행자 화면에서 출석, 지각, 퇴장과 라운드 관리

## 데모

- [19초 사용 데모](demo/demo.webm)
- [대표 화면](demo/thumbnail.png)

데모에는 테스트용 이름과 프로필만 사용했습니다. 진행자 로그인과 비밀번호 1004 입력 장면도 포함합니다.

## 배포 소스

`index.html`, `admin.html`, `worker.js`, `drizzle/`, `.openai/hosting.json`이 배포 소스입니다. `node build.mjs`를 실행하면 `dist/server/index.js`가 생성됩니다.

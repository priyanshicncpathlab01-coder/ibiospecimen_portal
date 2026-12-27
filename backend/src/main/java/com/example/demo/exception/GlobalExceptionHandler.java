package com.example.demo.exception;

import org.springframework.http.HttpStatus;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    // @Valid failures -> 400 {"message": "...", "errors": {"organization.name": "...", ...}}
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        Map<String, String> errors = new LinkedHashMap<>();
        for (FieldError fieldError : ex.getBindingResult().getFieldErrors()) {
            // Keep the first message per field
            errors.putIfAbsent(fieldError.getField(), fieldError.getDefaultMessage());
        }
        return body(HttpStatus.BAD_REQUEST, "Please correct the highlighted fields.", errors);
    }

    @ExceptionHandler(PasswordMismatchException.class)
    public ResponseEntity<Map<String, Object>> handlePasswordMismatch(PasswordMismatchException ex) {
        return body(HttpStatus.BAD_REQUEST, ex.getMessage(), Map.of("confirmPassword", ex.getMessage()));
    }

    @ExceptionHandler(InvalidFieldException.class)
    public ResponseEntity<Map<String, Object>> handleInvalidField(InvalidFieldException ex) {
        return body(HttpStatus.BAD_REQUEST, ex.getMessage(), Map.of(ex.getField(), ex.getMessage()));
    }

    @ExceptionHandler(EmailAlreadyExistsException.class)
    public ResponseEntity<Map<String, Object>> handleDuplicateEmail(EmailAlreadyExistsException ex) {
        return body(HttpStatus.CONFLICT, ex.getMessage(), Map.of("email", ex.getMessage()));
    }

    @ExceptionHandler(RequestNotCancellableException.class)
    public ResponseEntity<Map<String, Object>> handleNotCancellable(RequestNotCancellableException ex) {
        return body(HttpStatus.CONFLICT, ex.getMessage(), Map.of());
    }

    @ExceptionHandler(SpecimenRequestNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleRequestNotFound(SpecimenRequestNotFoundException ex) {
        return body(HttpStatus.NOT_FOUND, ex.getMessage(), Map.of());
    }

    @ExceptionHandler(CollectionRequirementsConflictException.class)
    public ResponseEntity<Map<String, Object>> handleRequirementsConflict(CollectionRequirementsConflictException ex) {
        return body(HttpStatus.CONFLICT, ex.getMessage(), Map.of());
    }

    @ExceptionHandler(RequestIdUnavailableException.class)
    public ResponseEntity<Map<String, Object>> handleRequestIdUnavailable(RequestIdUnavailableException ex) {
        return body(HttpStatus.CONFLICT, ex.getMessage(), Map.of());
    }

    // Two saves of the same record at once: the later one is refused instead of overwriting the first
    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    public ResponseEntity<Map<String, Object>> handleOptimisticLock(ObjectOptimisticLockingFailureException ex) {
        return body(HttpStatus.CONFLICT,
                "Someone else saved changes at the same time. Reload to see the latest version.", Map.of());
    }

    @ExceptionHandler(BankAccountLimitException.class)
    public ResponseEntity<Map<String, Object>> handleBankAccountLimit(BankAccountLimitException ex) {
        return body(HttpStatus.CONFLICT, ex.getMessage(), Map.of());
    }

    @ExceptionHandler(DuplicateBankAccountException.class)
    public ResponseEntity<Map<String, Object>> handleDuplicateBankAccount(DuplicateBankAccountException ex) {
        return body(HttpStatus.CONFLICT, ex.getMessage(), Map.of("accountNumber", ex.getMessage()));
    }

    @ExceptionHandler(BankingNotConfiguredException.class)
    public ResponseEntity<Map<String, Object>> handleBankingNotConfigured(BankingNotConfiguredException ex) {
        return body(HttpStatus.SERVICE_UNAVAILABLE, ex.getMessage(), Map.of());
    }

    @ExceptionHandler(CompanyUserException.class)
    public ResponseEntity<Map<String, Object>> handleCompanyUser(CompanyUserException ex) {
        return body(ex.getStatus(), ex.getMessage(),
                ex.getField() == null ? Map.of() : Map.of(ex.getField(), ex.getMessage()));
    }

    @ExceptionHandler(ProposalValidationException.class)
    public ResponseEntity<Map<String, Object>> handleProposalValidation(ProposalValidationException ex) {
        return body(HttpStatus.BAD_REQUEST, ex.getMessage(), ex.getErrors());
    }

    @ExceptionHandler(ProposalNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleProposalNotFound(ProposalNotFoundException ex) {
        return body(HttpStatus.NOT_FOUND, ex.getMessage(), Map.of());
    }

    @ExceptionHandler(ProposalNotEditableException.class)
    public ResponseEntity<Map<String, Object>> handleProposalNotEditable(ProposalNotEditableException ex) {
        return body(HttpStatus.CONFLICT, ex.getMessage(), Map.of());
    }

    // Uploads over spring.servlet.multipart.max-file-size
    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, Object>> handleUploadTooLarge(MaxUploadSizeExceededException ex) {
        return body(HttpStatus.CONTENT_TOO_LARGE, "Files can be up to 10 MB each.", Map.of("file", "Files can be up to 10 MB each."));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> handleUnreadable(HttpMessageNotReadableException ex) {
        return body(HttpStatus.BAD_REQUEST, "Malformed request body.", Map.of());
    }

    private ResponseEntity<Map<String, Object>> body(HttpStatus status, String message, Map<String, String> errors) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("message", message);
        body.put("errors", errors);
        return ResponseEntity.status(status).body(body);
    }
}

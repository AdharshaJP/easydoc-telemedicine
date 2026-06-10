package com.easydoc;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication
@EnableAsync
public class EasyDocApplication {
    public static void main(String[] args) {
        SpringApplication.run(EasyDocApplication.class, args);
    }
}
